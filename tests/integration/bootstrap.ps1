# Runs infrastructure/scripts/bootstrap.ps1 against a stand-in for Azure. Terraform is real, with a stack that needs no
# cloud, and the state really moves, but to a second file. Works in Windows PowerShell 5.1 and in PowerShell 7.
# Usage: tests/integration/bootstrap.ps1     Needs terraform 1.17.
$ErrorActionPreference = 'Stop'
$realTerraform = (Get-Command terraform -CommandType Application | Select-Object -First 1).Source
$work = Join-Path ([IO.Path]::GetTempPath()) "bootstrap-test-$PID"
$savedHome = $HOME
$subscription = '00000000-0000-0000-0000-000000000000'
$failures = 0

function check($name, $expected, $actual) {
    if ("$actual" -ceq "$expected") { Write-Host "ok    $name" }
    else { Write-Host "FAIL  ${name}: expected '$expected', got '$actual'"; $script:failures++ }
}

# Functions win over programs of the same name, so the script calls these.
function az {
    $global:LASTEXITCODE = 0
    $created = Test-Path $remote
    switch -Wildcard ("$args") {
        'account show*' { if ($azure.signedOut) { $global:LASTEXITCODE = 1 } else { "{`"id`":`"$subscription`",`"name`":`"Test`",`"user`":{`"name`":`"owner`"}}" } }
        'ad signed-in-user*' { '{"id":"me"}' }
        'role assignment*' { "[{`"roleDefinitionName`":`"$($azure.role)`"}]" }
        'rest*' { "{`"value`":[{`"roleTemplateId`":`"$($azure.directoryRole)`"}]}" }
        'group list*' {
            $names = @($azure.groups)
            if ($created) { $names += 'rg-portfolio', 'rg-portfolio-deployment' }
            ConvertTo-Json @($names | Where-Object { $_ } | ForEach-Object { @{ name = $_; tags = @{ application = $azure.tag } } })
        }
        'storage account list*' { '[{"name":"stateaccount"}]' }
        'ad app list*' { $azure.apps }
        'resource list*' { '[{"name":"one"},{"name":"two"}]' }
        'provider show*' {
            $namespace = $args[[array]::IndexOf([object[]]$args, '--namespace') + 1]
            $state = if ($azure.registeredNamespaces -contains $namespace) { 'Registered' } else { $azure.providerState }
            "{`"registrationState`":`"$state`"}"
        }
        'provider register*' {
            $namespace = $args[[array]::IndexOf([object[]]$args, '--namespace') + 1]
            $azure.registered += , $namespace
            $azure.registeredNamespaces += , $namespace
            '{}'
        }
        default { throw "Unexpected: az $args" }
    }
}

function terraform {
    $arguments = @($args | ForEach-Object { $_ -replace '^-backend-config=storage_account_name=.*', "-backend-config=path=$remote" })
    if ($args -contains '-migrate-state' -and $azure.refusals -gt 0) {
        $azure.refusals--
        $global:LASTEXITCODE = 1
        return 'Error: unexpected status 403 (403 This request is not authorized)'
    }
    & $realTerraform @arguments
}

function Read-Host { $azure.answer }
function Start-Sleep { $azure.waits++ }

function Reset {
    if (Test-Path $work) { Remove-Item $work -Recurse -Force }
    $script:remote = (Join-Path $work 'azure.tfstate') -replace '\\', '/'
    $script:folder = Join-Path $work 'portfolio-bootstrap'
    $script:azure = @{ role = 'Owner'; directoryRole = '62e90394-69f5-4237-9190-012177145e10'; groups = @(); tag = 'portfolio-platform'; apps = '[]'; answer = 'yes'; refusals = 0; waits = 0; providerState = 'Registered'; registered = @(); registeredNamespaces = @() }
    New-Item (Join-Path $work 'infrastructure/scripts'), (Join-Path $work 'infrastructure/terraform/bootstrap') -ItemType Directory -Force | Out-Null
    Copy-Item (Join-Path $PSScriptRoot '../../infrastructure/scripts/bootstrap.ps1') (Join-Path $work 'infrastructure/scripts')
    Copy-Item (Join-Path $PSScriptRoot '../../infrastructure/terraform/bootstrap/backend_override.tf.example') (Join-Path $work 'infrastructure/terraform/bootstrap')
    Set-Content (Join-Path $work 'infrastructure/terraform/bootstrap/.terraform.lock.hcl') ''
    Set-Stack 'one'
}

function Set-Stack($value, $extra = '') {
    Set-Content (Join-Path $work 'infrastructure/terraform/bootstrap/main.tf') @"
terraform {
  backend "local" {}
}
resource "terraform_data" "scope" { input = "/subscriptions/$subscription" }
resource "terraform_data" "value" { triggers_replace = "$value" }
output "tf_state_storage_account" { value = "stateaccount" }
output "azure_client_id" { value = "client-id" }
output "azure_tenant_id" { value = "tenant-id" }
output "site_url" { value = "https://site.example" }
$extra
"@
}

function Invoke-Script {
    Set-Variable HOME $work -Scope Global -Force
    try { & (Join-Path $work 'infrastructure/scripts/bootstrap.ps1') *>&1 | Out-String -Width 500 }
    finally { Set-Variable HOME $savedHome -Scope Global -Force }
}
function Get-Stop($log) { if ($log -match 'STOPPED: (.*)') { $Matches[1].Trim() } }
function Get-LocalState { @(Get-ChildItem $folder -Recurse -Filter '*.tfstate*' -ErrorAction SilentlyContinue | Where-Object { $_.DirectoryName -notlike '*.terraform' }).Count }

Reset
$azure.refusals = 2
$log = Invoke-Script
check 'first run succeeds' '' (Get-Stop $log)
check 'waits until the role works' 2 $azure.waits
check 'the state has moved' 2 @((Get-Content $remote -Raw | ConvertFrom-Json).resources).Count
check 'no local state is left' 0 (Get-LocalState)
check 'no plan is left' $false (Test-Path (Join-Path $folder 'stack/bootstrap.tfplan'))
check 'prints the client ID' $true ($log -match 'AZURE_CLIENT_ID\s+client-id')
check 'prints the identity check' $true ($log -match 'az identity show --resource-group rg-portfolio-deployment --name id-portfolio-github --query name --output tsv')
$versions = Get-Content (Join-Path $PSScriptRoot '../../infrastructure/terraform/bootstrap/versions.tf') -Raw
check 'registers microsoft.insights' $true ($versions -cmatch '"microsoft.insights"')
check 'does not use the wrong Insights casing' $false ($versions -cmatch '"Microsoft.Insights"')
Reset
$azure.providerState = 'NotRegistered'
$log = Invoke-Script
check 'registers a missing provider' '' (Get-Stop $log)
check 'registers microsoft.insights' $true ($azure.registered -ccontains 'microsoft.insights')
check 'the plan after the move is empty' $false ($log -match 'please report')

$log = Invoke-Script
check 'second run succeeds' '' (Get-Stop $log)
check 'second run changes nothing' $true ($log -match 'No changes')
Set-Stack 'two'
check 'refuses to replace' 'The plan would delete or replace: terraform_data.value. Nothing was applied.' (Get-Stop (Invoke-Script))
Set-Stack 'one' 'resource "terraform_data" "new" {}'
check 'applies an addition' '' (Get-Stop (Invoke-Script))
check 'the addition is in the state' 3 @((Get-Content $remote -Raw | ConvertFrom-Json).resources).Count

Reset
Set-Stack 'one' "resource `"terraform_data`" `"broken`" {`n  provisioner `"local-exec`" { command = `"exit 1`" }`n}"
check 'a failed apply stops' $true ((Get-Stop (Invoke-Script)) -like "The command 'terraform apply' failed.*")
check 'a failed apply keeps the state' $true ((Get-LocalState) -gt 0)
Set-Stack 'one' 'resource "terraform_data" "broken" {}'
$log = Invoke-Script
check 'the next run continues' '' (Get-Stop $log)
check 'the next run says so' $true ($log -match 'continue an earlier run')
check 'the continued state has moved' 3 @((Get-Content $remote -Raw | ConvertFrom-Json).resources).Count

Reset
$azure.refusals = 100
check 'gives up when access stays refused' $true ((Get-Stop (Invoke-Script)) -like 'The state could not be moved.*')
check 'keeps the state then' $true ((Get-LocalState) -gt 0)
$azure.refusals = 0
check 'moves it on the next run' '' (Get-Stop (Invoke-Script))

$refusals = @(
    @{ name = 'signed out'; set = { $azure.signedOut = $true }; stop = "You are not signed in*" }
    @{ name = 'not Owner'; set = { $azure.role = 'Contributor' }; stop = 'You are not Owner*' }
    @{ name = 'no role in Entra ID'; set = { $azure.directoryRole = 'other' }; stop = 'You need the role*' }
    @{ name = 'foreign platform group'; set = { $azure.groups = @('rg-portfolio') }; stop = 'The resource group rg-portfolio exists*' }
    @{ name = 'foreign deployment group'; set = { $azure.groups = @('rg-portfolio-deployment'); $azure.tag = 'other' }; stop = 'The resource group rg-portfolio-deployment exists*' }
    @{ name = 'foreign application'; set = { $azure.apps = '[{"displayName":"portfolio-analytics-admin"}]' }; stop = 'The Entra application*' }
    @{ name = 'no confirmation'; set = { $azure.answer = 'no' }; stop = 'You did not confirm*' }
)
foreach ($case in $refusals) {
    Reset
    . $case.set
    check "refuses: $($case.name)" $true ((Get-Stop (Invoke-Script)) -like $case.stop)
    check "nothing is created: $($case.name)" $false (Test-Path $folder)
}
Reset
$azure.groups = @('DGT')
check 'names similar groups' $true ((Invoke-Script) -match 'stay unused: DGT')

Remove-Item $work -Recurse -Force
if ($failures) { throw "$failures check(s) failed" }
