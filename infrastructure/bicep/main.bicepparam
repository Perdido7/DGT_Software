using 'main.bicep'

// Placeholders below only make the file compile. Set the real values as environment variables, or copy the
// file to a git-ignored main.local.bicepparam. None of them is a secret.

param containerImage = readEnvironmentVariable('CONTAINER_IMAGE', 'ghcr.io/example/portfolio-platform:placeholder')
param entraTenantId = readEnvironmentVariable('ENTRA_TENANT_ID', '00000000-0000-0000-0000-000000000000')
param entraClientId = readEnvironmentVariable('ENTRA_CLIENT_ID', '00000000-0000-0000-0000-000000000000')

// Comma-separated object IDs. Empty when administrators get the Analytics.Admin app role instead.
param adminObjectIds = filter(split(readEnvironmentVariable('ADMIN_OBJECT_IDS', ''), ','), id => !empty(id))

param budgetContactEmails = [
  readEnvironmentVariable('BUDGET_EMAIL', 'owner@example.com')
]
param budgetStartDate = readEnvironmentVariable('BUDGET_START_DATE', '2027-01-01T00:00:00Z')

param customDomain = readEnvironmentVariable('CUSTOM_DOMAIN', '')
param customDomainValidation = readEnvironmentVariable('CUSTOM_DOMAIN_VALIDATION', 'CNAME')
