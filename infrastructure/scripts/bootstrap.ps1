# Connects Azure with this GitHub repository. The owner runs it once, where the Azure CLI is signed in:
#
#   irm https://raw.githubusercontent.com/Perdido7/DGT_Software/main/infrastructure/scripts/bootstrap.ps1 | iex
#
# It applies the Terraform stack "bootstrap", registers the resource providers and moves its state to Azure. Running it
# again is safe: it continues after an error, or applies what has changed in the stack. Works in Windows PowerShell 5.1
# and in PowerShell 7.
& {
    Set-StrictMode -Off
    $ErrorActionPreference = 'Stop'
    $ProgressPreference = 'SilentlyContinue' # The progress bar makes downloads in Windows PowerShell very slow.

    $repository = 'Perdido7/DGT_Software'
    $platformGroup = 'rg-portfolio'
    $deploymentGroup = 'rg-portfolio-deployment'
    $signInApp = 'portfolio-analytics-admin'
    $terraformVersion = '1.17.3'
    # From the signed list of HashiCorp: https://releases.hashicorp.com/terraform/1.17.3/terraform_1.17.3_SHA256SUMS
    $terraformHashes = @{
        windows_amd64 = '21755094fca331f6e29c07f8cb43fbf2827416ed35798eea32fcf6dade10b1b9'
        linux_amd64   = 'c020da3e2b9e6ab1484119034bfe4233aa2b1669fc10e2455edded020ccd0510'
        darwin_arm64  = '1ec818694f4905a016f34daf131ea6e8a058d1c8fb031eca3b63a19d1f22d184'
    }

    # Not a temporary folder: until the state is in Azure, this is its only copy.
    $root = Join-Path $HOME 'portfolio-bootstrap'
    $stack = Join-Path $root 'stack'
    $localState = Join-Path $stack 'terraform.tfstate'
    $stateCopy = Join-Path $root 'state-before-move.tfstate'
    $planFile = Join-Path $stack 'bootstrap.tfplan'

    function Write-Step($text) { Write-Host "`n== $text" -ForegroundColor Cyan }

    # While the preference is "Stop", Windows PowerShell turns redirected error output of a program into an exception. The
    # functions that run programs therefore set it to "Continue" for themselves and check the exit code.
    function Invoke-Azure {
        $ErrorActionPreference = 'Continue'
        & az @args --only-show-errors --output json
        if ($LASTEXITCODE -ne 0) { throw "The command 'az $args' failed." }
    }

    function Get-Azure {
        $text = Invoke-Azure @args
        $value = ($text -join "`n") | ConvertFrom-Json
        $value # On its own line, because Windows PowerShell returns a JSON array as one object.
    }

    function Invoke-Terraform {
        $ErrorActionPreference = 'Continue'
        & $terraform "-chdir=$stack" @args
        if ($LASTEXITCODE -ne 0) { throw "The command 'terraform $($args[0])' failed. Your files are kept in $root. Run this script again after the cause is fixed." }
    }

    function Get-Terraform {
        $installed = Get-Command terraform -ErrorAction SilentlyContinue
        if ($installed -and ((& terraform version -json) -join "`n" | ConvertFrom-Json).terraform_version -like '1.17.*') { return 'terraform' }

        $platform = if ($env:OS -eq 'Windows_NT') { 'windows_amd64' } elseif ($IsMacOS) { 'darwin_arm64' } else { 'linux_amd64' }
        $folder = Join-Path $root "terraform-$terraformVersion"
        $program = Join-Path $folder $(if ($env:OS -eq 'Windows_NT') { 'terraform.exe' } else { 'terraform' })
        if (-not (Test-Path $program)) {
            Write-Host "Downloading Terraform $terraformVersion"
            $zip = Join-Path $root 'terraform.zip'
            Invoke-WebRequest -UseBasicParsing -OutFile $zip "https://releases.hashicorp.com/terraform/$terraformVersion/terraform_${terraformVersion}_$platform.zip"
            if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $terraformHashes[$platform]) {
                Remove-Item $zip
                throw 'The downloaded Terraform has the wrong checksum.'
            }
            Expand-Archive $zip $folder -Force
            Remove-Item $zip
            if ($env:OS -ne 'Windows_NT') { chmod +x $program }
        }
        $program
    }

    function Copy-Stack {
        $source = if ($PSScriptRoot) { Join-Path $PSScriptRoot '../terraform/bootstrap' }
        if (-not $source -or -not (Test-Path $source)) {
            Write-Host "Downloading the code from github.com/$repository"
            $zip = Join-Path $root 'source.zip'
            $folder = Join-Path $root 'source'
            if (Test-Path $folder) { Remove-Item $folder -Recurse -Force }
            Invoke-WebRequest -UseBasicParsing -OutFile $zip "https://github.com/$repository/archive/refs/heads/main.zip"
            Expand-Archive $zip $folder -Force
            Remove-Item $zip
            $source = Join-Path (Get-ChildItem $folder -Directory | Select-Object -First 1).FullName 'infrastructure/terraform/bootstrap'
        }
        New-Item $stack -ItemType Directory -Force | Out-Null
        Get-ChildItem $stack -Filter *.tf | Remove-Item
        Copy-Item (Join-Path $source '*.tf') $stack
        Copy-Item (Join-Path $source '.terraform.lock.hcl') $stack -Force
        Copy-Item (Join-Path $source 'backend_override.tf.example') $stack -Force
    }

    # Returns whether the plan changes anything. Refuses to delete, except a resource that an interrupted run left half-made.
    function Test-Plan {
        $ErrorActionPreference = 'Continue'
        & $terraform "-chdir=$stack" plan -input=false -detailed-exitcode "-out=$planFile" | ForEach-Object { Write-Host $_ }
        if ($LASTEXITCODE -eq 0) { return $false }
        if ($LASTEXITCODE -ne 2) { throw "The plan failed. Nothing was applied. Your files are kept in $root." }
        $plan = (& $terraform "-chdir=$stack" show -json $planFile) -join "`n" | ConvertFrom-Json
        $deleted = @($plan.resource_changes | Where-Object { $_.change.actions -contains 'delete' -and $_.action_reason -ne 'replace_because_tainted' })
        if ($deleted) { throw "The plan would delete or replace: $(($deleted | ForEach-Object { $_.address }) -join ', '). Nothing was applied." }
        $true
    }

    function Move-State($account) {
        Copy-Item $localState $stateCopy -Force
        Remove-Item (Join-Path $stack 'backend_override.tf')
        for ($attempt = 1; ; $attempt++) {
            $ErrorActionPreference = 'Continue'
            $log = (& $terraform "-chdir=$stack" init -input=false -lockfile=readonly -migrate-state -force-copy "-backend-config=storage_account_name=$account" 2>&1 | Out-String)
            $code = $LASTEXITCODE
            $ErrorActionPreference = 'Stop'
            if ($code -eq 0) { break }
            if ($log -notmatch '403|Authorization' -or $attempt -ge 30) { throw "The state could not be moved. It is kept in $root.`n$log" }
            Write-Host 'Azure is still activating the new role. Next attempt in 30 seconds.'
            Start-Sleep -Seconds 30
        }
        $before = Get-Content $stateCopy -Raw | ConvertFrom-Json
        $after = (& $terraform "-chdir=$stack" state pull) -join "`n" | ConvertFrom-Json
        if (-not $after.lineage -or $after.lineage -ne $before.lineage -or @($after.resources).Count -ne @($before.resources).Count) {
            throw "The state in Azure differs from the local one, which is kept in $root."
        }
        Remove-Item $stateCopy
        Get-ChildItem $stack -Filter 'terraform.tfstate*' | Remove-Item
    }

    try {
        [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

        Write-Step 'Checking the account'
        if (-not (Get-Command az -ErrorAction SilentlyContinue)) { throw 'The Azure CLI is missing. Install it: https://aka.ms/installazurecli' }
        try { $account = Get-Azure account show } catch { throw "You are not signed in. Run 'az login' first." }
        $scope = "/subscriptions/$($account.id)"
        $me = Get-Azure ad signed-in-user show
        $roles = @(Get-Azure role assignment list --assignee $me.id --scope $scope --include-inherited --include-groups)
        if ($roles.roleDefinitionName -notcontains 'Owner') { throw "You are not Owner of the subscription '$($account.name)'." }
        $directoryRoles = @((Get-Azure rest --method get --url https://graph.microsoft.com/v1.0/me/transitiveMemberOf/microsoft.graph.directoryRole).value)
        # The same in every tenant: Global Administrator, Application Administrator, Cloud Application Administrator.
        $suitable = '62e90394-69f5-4237-9190-012177145e10', '9b895d92-2cd3-44c7-9d02-a6ac2d5ea5c3', '158c047a-c907-4556-b7ef-446551a6b5f7'
        if (-not ($directoryRoles.roleTemplateId | Where-Object { $_ -in $suitable })) { throw 'You need the role Global Administrator or Application Administrator in Entra ID.' }

        Write-Step 'Checking what already exists'
        $groups = @(Get-Azure group list)
        $hasLocalState = (Test-Path $localState) -and @((Get-Content $localState -Raw | ConvertFrom-Json).resources).Count -gt 0
        $stateAccount = $null
        if ($hasLocalState) {
            $text = Get-Content $localState -Raw
            if ($text -match '/subscriptions/' -and $text -notmatch [regex]::Escape($scope)) { throw "$localState belongs to another subscription." }
            $task = 'continue an earlier run'
        }
        elseif ($groups.name -contains $deploymentGroup) {
            $tags = ($groups | Where-Object { $_.name -eq $deploymentGroup }).tags
            $accounts = @(Get-Azure storage account list --resource-group $deploymentGroup)
            if ($tags.application -ne 'portfolio-platform' -or $accounts.Count -ne 1) { throw "The resource group $deploymentGroup exists, but this script did not create it. Nothing was changed." }
            $stateAccount = $accounts[0].name
            $task = 'update the existing setup'
        }
        else {
            if ($groups.name -contains $platformGroup) { throw "The resource group $platformGroup exists, but this script did not create it. Nothing was changed." }
            if (@(Get-Azure ad app list --display-name $signInApp | Where-Object { $_.displayName -eq $signInApp })) { throw "The Entra application $signInApp exists, but this script did not create it. Nothing was changed." }
            $task = "create two resource groups with the state storage, the Container Apps environment and the`n                identity for GitHub, and one application in Entra ID for the sign-in"
        }

        Write-Host "Subscription    $($account.name) ($($account.id))"
        Write-Host "Signed in as    $($account.user.name)"
        Write-Host "The script will $task."
        Write-Host 'It costs about 0.01 USD a month by calculation and does not publish the site.'
        $similar = @($groups.name | Where-Object { $_ -match 'portfolio|dgt' -and $_ -notin $platformGroup, $deploymentGroup })
        if ($similar) { Write-Host "These groups have a similar name and stay unused: $($similar -join ', ')" -ForegroundColor Yellow }
        if ((Read-Host "Type 'yes' to continue") -ne 'yes') { throw 'You did not confirm. Nothing was changed.' }

        Write-Step 'Preparing Terraform'
        New-Item $root -ItemType Directory -Force | Out-Null
        $terraform = Get-Terraform
        Copy-Stack
        if ($stateAccount) {
            Invoke-Terraform init -input=false -lockfile=readonly -reconfigure "-backend-config=storage_account_name=$stateAccount"
            $state = (& $terraform "-chdir=$stack" state pull) -join "`n" | ConvertFrom-Json
            if (@($state.resources).Count -eq 0) { throw "The state in $stateAccount is empty, although the resources exist. Nothing was changed." }
        }
        else {
            Copy-Item (Join-Path $stack 'backend_override.tf.example') (Join-Path $stack 'backend_override.tf') -Force
            Invoke-Terraform init -input=false -lockfile=readonly -reconfigure
        }

        Write-Step 'Planning and applying'
        if (Test-Plan) { Invoke-Terraform apply -input=false $planFile }
        Remove-Item $planFile

        # Terraform registers these too, but only when the name matches the one Azure returns. The pipeline cannot register a provider.
        Write-Step 'Registering the resource providers'
        foreach ($namespace in 'Microsoft.App', 'Microsoft.Consumption', 'microsoft.insights', 'Microsoft.ManagedIdentity', 'Microsoft.OperationalInsights', 'Microsoft.Storage') {
            $registration = (Get-Azure provider show --namespace $namespace).registrationState
            if ($registration -ne 'Registered') {
                Write-Host "Registering $namespace"
                Invoke-Azure provider register --namespace $namespace --wait | Out-Null
                $registration = (Get-Azure provider show --namespace $namespace).registrationState
                if ($registration -ne 'Registered') { throw "The provider $namespace is still $registration." }
            }
        }

        if (-not $stateAccount) {
            Write-Step 'Moving the state to Azure'
            Move-State (& $terraform "-chdir=$stack" output -raw tf_state_storage_account)
            Write-Host 'The state is in Azure. The local copy is deleted.'
            $changed = Test-Plan
            Remove-Item $planFile
            if ($changed) { Write-Host 'The plan after the move still shows the changes above. The setup works, but please report them.' -ForegroundColor Yellow }
        }

        Write-Step 'Result'
        foreach ($group in $platformGroup, $deploymentGroup) {
            Write-Host "$group contains: $(@(Get-Azure resource list --resource-group $group).name -join ', ')"
        }
        $unexpected = @((Get-Azure group list).name | Where-Object { $_ -notin $groups.name -and $_ -notin $platformGroup, $deploymentGroup })
        if ($unexpected) { Write-Host "Azure also created: $($unexpected -join ', '). Please report it." -ForegroundColor Yellow }

        $output = (& $terraform "-chdir=$stack" output -json) -join "`n" | ConvertFrom-Json
        Write-Host "`nAdd these two secrets in GitHub, if they are missing:" -ForegroundColor Green
        Write-Host "https://github.com/$repository/settings/environments > production > Environment secrets`n"
        Write-Host "  AZURE_CLIENT_ID   $($output.azure_client_id.value)"
        Write-Host "  AZURE_TENANT_ID   $($output.azure_tenant_id.value)"
        Write-Host "`nAZURE_CLIENT_ID is the client ID of id-portfolio-github, not the subscription ID and not the ID of $signInApp."
        Write-Host "The identity exists if this prints id-portfolio-github:"
        Write-Host "  az identity show --resource-group $deploymentGroup --name id-portfolio-github --query name --output tsv"
        Write-Host "`nAddress of the site after its first deployment: $($output.site_url.value)"
        if ($output.dns.value -and $output.site_url.value -notlike '*.azurecontainerapps.io') {
            Write-Host "DNS records, see docs/deployment/production.md: cname_target $($output.dns.value.cname_target), a_record $($output.dns.value.a_record), txt_asuid $($output.dns.value.txt_asuid)"
        }
    }
    catch {
        Write-Host "`nSTOPPED: $($_.Exception.Message)" -ForegroundColor Red
    }
}
