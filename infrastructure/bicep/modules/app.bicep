metadata description = 'Container Apps environment, the container app, optional logs and an optional custom domain.'

param location string
param tags object
param namePrefix string
param containerImage string

@description('Resource ID of the user-assigned identity.')
param identityId string

param minReplicas int

@allowed(['log-analytics', 'none'])
param logDestination string

param logDailyCapGb string
param customDomain string

@allowed(['CNAME', 'HTTP'])
param customDomainValidation string

param environmentVariables { name: string, value: string }[]

var keepLogs = logDestination == 'log-analytics'
var hasCustomDomain = !empty(customDomain)

resource workspace 'Microsoft.OperationalInsights/workspaces@2026-03-01' = if (keepLogs) {
  name: 'log-${namePrefix}'
  location: location
  tags: tags
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30
    workspaceCapping: { dailyQuotaGb: json(logDailyCapGb) }
    features: { disableLocalAuth: true }
  }
}

resource environment 'Microsoft.App/managedEnvironments@2026-07-01' = {
  name: 'cae-${namePrefix}'
  location: location
  tags: tags
  properties: {
    // 'azure-monitor' plus a diagnostic setting reaches the same workspace as 'log-analytics',
    // but the template never has to read the shared key of the workspace.
    appLogsConfiguration: { destination: keepLogs ? 'azure-monitor' : 'none' }
    workloadProfiles: [
      { name: 'Consumption', workloadProfileType: 'Consumption' }
    ]
    zoneRedundant: false
  }
}

// This resource type has no stable API version.
resource diagnostics 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = if (keepLogs) {
  scope: environment
  name: 'container-logs'
  properties: {
    workspaceId: workspace.id
    logs: [
      { category: 'ContainerAppConsoleLogs', enabled: true }
      { category: 'ContainerAppSystemLogs', enabled: true }
    ]
  }
}

resource app 'Microsoft.App/containerApps@2026-07-01' = {
  name: 'ca-${namePrefix}'
  location: location
  tags: tags
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: { '${identityId}': {} }
  }
  properties: {
    environmentId: environment.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      maxInactiveRevisions: 5
      ingress: {
        external: true
        targetPort: 8080
        transport: 'auto'
        allowInsecure: false
        customDomains: hasCustomDomain ? [{ name: customDomain, bindingType: 'Auto' }] : []
      }
    }
    template: {
      containers: [
        {
          name: 'web'
          image: containerImage
          resources: {
            cpu: json('0.25')
            memory: '0.5Gi'
          }
          env: environmentVariables
          // All three probes use /health/live. /health/ready also calls storage: a missing table must not take the
          // pages offline, and a visitor waiting for a cold start should not wait for that call as well.
          probes: [
            {
              // Checked often, because somebody is waiting. 10 is the documented maximum, so a start may take 20 seconds.
              type: 'Startup'
              httpGet: { path: '/health/live', port: 8080 }
              periodSeconds: 2
              timeoutSeconds: 1
              failureThreshold: 10
            }
            {
              type: 'Readiness'
              httpGet: { path: '/health/live', port: 8080 }
              periodSeconds: 5
              timeoutSeconds: 3
              failureThreshold: 3
            }
            {
              type: 'Liveness'
              httpGet: { path: '/health/live', port: 8080 }
              periodSeconds: 30
              timeoutSeconds: 3
              failureThreshold: 3
            }
          ]
        }
      ]
      scale: {
        minReplicas: minReplicas
        maxReplicas: 2
        rules: [
          {
            name: 'http'
            http: { metadata: { concurrentRequests: '50' } }
          }
        ]
      }
    }
  }
}

resource certificate 'Microsoft.App/managedEnvironments/managedCertificates@2026-07-01' = if (hasCustomDomain) {
  parent: environment
  name: 'cert-${uniqueString(customDomain)}'
  location: location
  tags: tags
  properties: {
    subjectName: customDomain
    domainControlValidation: customDomainValidation
  }
  dependsOn: [app]
}

output containerAppName string = app.name
output defaultHostName string = app.properties.configuration.ingress.fqdn
output environmentStaticIp string = environment.properties.staticIp
output domainVerificationId string = app.properties.customDomainVerificationId
