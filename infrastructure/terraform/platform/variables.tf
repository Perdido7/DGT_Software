variable "name_prefix" {
  description = "Prefix of the resource names. Must be the value used in the bootstrap stack."
  type        = string
  default     = "portfolio"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{1,10}[a-z0-9]$", var.name_prefix))
    error_message = "Use 3 to 12 lower-case letters, digits or hyphens. Start with a letter and do not end with a hyphen."
  }
}

variable "container_image" {
  description = "Image for the creation of the app, by digest: ghcr.io/<owner>/<name>@sha256:<digest>. Later images are released by infrastructure/scripts/deploy-image.sh."
  type        = string

  validation {
    condition     = can(regex("^[a-z0-9.-]+(/[a-z0-9._-]+)+@sha256:[0-9a-f]{64}$", var.container_image))
    error_message = "Use a lower-case image name followed by @sha256: and 64 hexadecimal digits."
  }
}

variable "filter_bots" {
  description = "Drop events from user agents that identify themselves as bots."
  type        = bool
  default     = true
}

variable "min_replicas" {
  description = "0 lets the app scale to zero. 1 removes the cold start and is billed around the clock."
  type        = number
  default     = 0

  validation {
    condition     = contains([0, 1], var.min_replicas)
    error_message = "Use 0 or 1. More replicas cost more than the budget of this platform."
  }
}

variable "keep_logs" {
  description = "Keep container logs for 30 days in Log Analytics. Without it only the live log stream exists."
  type        = bool
  default     = true
}

variable "log_daily_cap_gb" {
  description = "Daily ingestion cap in GB. 0.1 GB a day stays under the 5 GB that are free each month."
  type        = number
  default     = 0.1

  validation {
    condition     = var.log_daily_cap_gb >= 0.03 && var.log_daily_cap_gb <= 1
    error_message = "Use 0.03 to 1 GB. There is no unlimited setting on purpose, because ingestion is billed per GB."
  }
}

variable "custom_domain" {
  description = "Custom host name, for example www.example.com. Its DNS records must exist first. Empty means none."
  type        = string
  default     = ""

  validation {
    condition     = var.custom_domain == "" || can(regex("^([a-z0-9]([a-z0-9-]*[a-z0-9])?\\.)+[a-z]{2,}$", var.custom_domain))
    error_message = "Use a lower-case host name without https:// and without a path."
  }
}

variable "custom_domain_validation" {
  description = "CNAME for a subdomain, HTTP for an apex domain."
  type        = string
  default     = "CNAME"

  validation {
    condition     = contains(["CNAME", "HTTP"], var.custom_domain_validation)
    error_message = "Use CNAME or HTTP."
  }
}

variable "budget_amount" {
  description = "Monthly budget in the billing currency of the subscription. It sends e-mail and stops nothing."
  type        = number
  default     = 5

  validation {
    condition     = var.budget_amount >= 1
    error_message = "Use at least 1."
  }
}

# Not a credential. "sensitive" keeps the address out of plans, which appear in the public log of GitHub Actions.
variable "budget_email" {
  description = "Additional address for the budget alerts. The owners of the resource group are always informed."
  type        = string
  default     = ""
  sensitive   = true

  validation {
    condition     = var.budget_email == "" || can(regex("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$", var.budget_email))
    error_message = "Use one e-mail address."
  }
}
