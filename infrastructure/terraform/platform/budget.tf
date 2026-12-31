resource "azurerm_consumption_budget_resource_group" "main" {
  name              = "budget-${var.name_prefix}"
  resource_group_id = data.azurerm_resource_group.main.id
  amount            = var.budget_amount
  time_grain        = "Monthly"

  time_period {
    start_date = formatdate("YYYY-MM-01'T'00:00:00Z", plantimestamp())
  }

  dynamic "notification" {
    for_each = [
      { type = "Actual", percent = 50 },
      { type = "Actual", percent = 100 },
      { type = "Forecasted", percent = 100 },
    ]

    content {
      operator       = "GreaterThan"
      threshold      = notification.value.percent
      threshold_type = notification.value.type
      contact_roles  = ["Owner"]
      contact_emails = compact([var.budget_email])
    }
  }

  # A budget starts in the month of its creation. Azure refuses to change that later.
  lifecycle {
    ignore_changes = [time_period]
  }
}
