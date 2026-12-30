variable "location" {
  description = "Azure region of every resource. Comparison of regions: docs/deployment/cost-estimate.md."
  type        = string
  default     = "polandcentral"
}

variable "name_prefix" {
  description = "Prefix of the resource names. The platform stack must use the same value."
  type        = string
  default     = "portfolio"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{1,10}[a-z0-9]$", var.name_prefix))
    error_message = "Use 3 to 12 lower-case letters, digits or hyphens. Start with a letter and do not end with a hyphen."
  }
}

variable "github_repository" {
  description = "Repository that may deploy. GitHub puts the numeric IDs into the token, so a new repository under an old name gets no access. Both IDs are public: https://api.github.com/repos/<owner>/<name>."
  type = object({
    owner    = string
    owner_id = number
    name     = string
    id       = number
  })
  default = {
    owner    = "Perdido7"
    owner_id = 23255811
    name     = "DGT_Software"
    id       = 1518073290
  }
}

variable "github_environment" {
  description = "GitHub environment whose jobs may sign in to Azure."
  type        = string
  default     = "production"
}

variable "custom_domain" {
  description = "Custom host name of the site, for example www.example.com. Empty while there is none."
  type        = string
  default     = ""

  validation {
    condition     = var.custom_domain == "" || can(regex("^([a-z0-9]([a-z0-9-]*[a-z0-9])?\\.)+[a-z]{2,}$", var.custom_domain))
    error_message = "Use a lower-case host name without https:// and without a path."
  }
}

variable "administrator_object_ids" {
  description = "Entra object IDs of the people who may open the dashboard. Empty means the person who runs this stack."
  type        = set(string)
  default     = []
}
