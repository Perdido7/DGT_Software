metadata description = 'Storage account with the Analytics table, the data-protection container and the data roles of the app.'

param location string
param tags object

@minLength(3)
@maxLength(24)
param storageAccountName string

@description('Principal ID of the managed identity used by the app.')
param principalId string

resource account 'Microsoft.Storage/storageAccounts@2026-09-01' = {
  name: storageAccountName
  location: location
  tags: tags
  kind: 'StorageV2'
  sku: { name: 'Standard_LRS' }
  properties: {
    accessTier: 'Hot'
    allowBlobPublicAccess: false
    allowCrossTenantReplication: false
    allowSharedKeyAccess: false
    defaultToOAuthAuthentication: true
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    // Without a virtual network the app reaches storage over its public endpoint. Entra ID is the only way in.
    publicNetworkAccess: 'Enabled'
  }

  resource tables 'tableServices' = {
    name: 'default'

    resource analytics 'tables' = {
      name: 'Analytics'
    }
  }

  resource blobs 'blobServices' = {
    name: 'default'
    properties: {
      deleteRetentionPolicy: { enabled: true, days: 7 }
      containerDeleteRetentionPolicy: { enabled: true, days: 7 }
    }

    resource dataProtection 'containers' = {
      name: 'dataprotection'
      properties: { publicAccess: 'None' }
    }
  }
}

var tableDataContributor = subscriptionResourceId(
  'Microsoft.Authorization/roleDefinitions',
  '0a9a7e1f-b9d0-4cc4-a60d-0319b160aaa3'
)
var blobDataContributor = subscriptionResourceId(
  'Microsoft.Authorization/roleDefinitions',
  'ba92f5b4-2d11-453d-a403-e96b0029c9fe'
)

resource tableAccess 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: account::tables::analytics
  name: guid(account::tables::analytics.id, principalId, tableDataContributor)
  properties: {
    roleDefinitionId: tableDataContributor
    principalId: principalId
    principalType: 'ServicePrincipal'
  }
}

resource blobAccess 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: account::blobs::dataProtection
  name: guid(account::blobs::dataProtection.id, principalId, blobDataContributor)
  properties: {
    roleDefinitionId: blobDataContributor
    principalId: principalId
    principalType: 'ServicePrincipal'
  }
}

output storageAccountName string = account.name
output tableServiceUri string = account.properties.primaryEndpoints.table
output blobServiceUri string = account.properties.primaryEndpoints.blob
