plugin "terraform" {
  enabled = true
  preset  = "all"
}

plugin "azurerm" {
  enabled = true
  version = "0.33.0"
  source  = "github.com/terraform-linters/tflint-ruleset-azurerm"
}

# The stacks are split by topic (storage.tf, app.tf, ...), not into one main.tf.
rule "terraform_standard_module_structure" {
  enabled = false
}
