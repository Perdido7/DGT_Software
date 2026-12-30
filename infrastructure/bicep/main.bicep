metadata description = 'Portfolio platform: one container app, one storage account, optional logs and domain.'

targetScope = 'resourceGroup'

@description('Azure region for every resource. Comparison of regions: docs/deployment/cost-estimate.md.')
param location string = 'polandcentral'

@description('Prefix of the resource names.')
@minLength(3)
@maxLength(12)
param namePrefix string = 'portfolio'

@description('Image reference. Prefer a digest: ghcr.io/<owner>/<name>@sha256:<digest>.')
param containerImage string

@description('Tenant that signs administrators in.')
param entraTenantId string = tenant().tenantId

@description('Application (client) ID of the sign-in app registration. It is an identifier, not a secret.')
param entraClientId string

@description('Object IDs of administrators, as an alternative to the Analytics.Admin app role.')
param adminObjectIds string[] = []

@description('Drop events from user agents that identify themselves as bots.')
param filterBots bool = true

@description('0 lets the app scale to zero. 1 removes the cold start and is billed around the clock.')
@minValue(0)
@maxValue(1)
param minReplicas int = 0

@description('log-analytics keeps container logs for 30 days. none keeps only the live log stream.')
@allowed(['log-analytics', 'none'])
param logDestination string = 'log-analytics'

@description('Daily ingestion cap in GB, as a string because Bicep has no decimal literals. 0.1 GB a day stays under the 5 GB free each month.')
param logDailyCapGb string = '0.1'

@description('Custom host name, for example www.example.com. Leave empty for the first deployment: the DNS records need values that only exist after it.')
param customDomain string = ''

@description('CNAME for a subdomain, HTTP for an apex domain.')
@allowed(['CNAME', 'HTTP'])
param customDomainValidation string = 'CNAME'

@description('Monthly budget in the billing currency of the subscription. It sends e-mail and stops nothing.')
@minValue(1)
param budgetAmount int = 5

@description('Addresses that receive budget alerts.')
@minLength(1)
param budgetContactEmails string[]

@description('First day of the month in which the budget is first created, for example 2027-01-01T00:00:00Z. Keep the value on later deployments.')
param budgetStartDate string

param tags object = {
  application: 'portfolio-platform'
  environment: 'production'
  managedBy: 'bicep'
}

// User-assigned, not system-assigned: a system-assigned identity exists only after the app does, so the
// first replica would start before its role assignments. This one is created first and survives a rebuilt app.
resource identity 'Microsoft.ManagedIdentity/userAssignedIdentities@2024-11-30' = {
  name: 'id-${namePrefix}'
  location: location
  tags: tags
}

module storage 'modules/storage.bicep' = {
  params: {
    location: location
    tags: tags
    storageAccountName: 'st${take(toLower(replace(namePrefix, '-', '')), 9)}${uniqueString(resourceGroup().id)}'
    principalId: identity.properties.principalId
  }
}

module app 'modules/app.bicep' = {
  params: {
    location: location
    tags: tags
    namePrefix: namePrefix
    containerImage: containerImage
    identityId: identity.id
    minReplicas: minReplicas
    logDestination: logDestination
    logDailyCapGb: logDailyCapGb
    customDomain: customDomain
    customDomainValidation: customDomainValidation
    environmentVariables: concat(
      [
        { name: 'ASPNETCORE_ENVIRONMENT', value: 'Production' }
        // Outputs of the storage module, so the role assignments inside it exist before the app starts.
        { name: 'Storage__TableServiceUri', value: storage.outputs.tableServiceUri }
        { name: 'Storage__BlobServiceUri', value: storage.outputs.blobServiceUri }
        { name: 'Storage__ManagedIdentityClientId', value: identity.properties.clientId }
        { name: 'Entra__TenantId', value: entraTenantId }
        { name: 'Entra__ClientId', value: entraClientId }
        { name: 'Analytics__FilterBots', value: string(filterBots) }
      ],
      map(adminObjectIds, (id, index) => { name: 'Entra__AdminObjectIds__${index}', value: id })
    )
  }
}

resource budget 'Microsoft.Consumption/budgets@2026-06-01' = {
  name: 'budget-${namePrefix}'
  properties: {
    category: 'Cost'
    amount: budgetAmount
    timeGrain: 'Monthly'
    timePeriod: {
      startDate: budgetStartDate
    }
    notifications: {
      actualOver50Percent: {
        enabled: true
        operator: 'GreaterThan'
        threshold: 50
        thresholdType: 'Actual'
        contactEmails: budgetContactEmails
      }
      actualOver100Percent: {
        enabled: true
        operator: 'GreaterThan'
        threshold: 100
        thresholdType: 'Actual'
        contactEmails: budgetContactEmails
      }
      forecastOver100Percent: {
        enabled: true
        operator: 'GreaterThan'
        threshold: 100
        thresholdType: 'Forecasted'
        contactEmails: budgetContactEmails
      }
    }
  }
}

output containerAppName string = app.outputs.containerAppName
output defaultHostName string = app.outputs.defaultHostName
output siteUrl string = 'https://${empty(customDomain) ? app.outputs.defaultHostName : customDomain}'
output environmentStaticIp string = app.outputs.environmentStaticIp
output domainVerificationId string = app.outputs.domainVerificationId
output storageAccountName string = storage.outputs.storageAccountName
