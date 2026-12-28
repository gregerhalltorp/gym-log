# Your values go in terraform.tfvars, which git ignores. See terraform.tfvars.example.

variable "project" {
  description = "The Google Cloud project's id."
  type        = string
}

variable "billing_account" {
  description = "The billing account that pays, like 000000-000000-000000."
  type        = string
}

variable "claude_organization" {
  description = "The organization's id in the Claude Console."
  type        = string
}

variable "claude_workspace" {
  description = "The id of Träna's own workspace in the Claude Console."
  type        = string

  validation {
    condition     = startswith(var.claude_workspace, "wrkspc_")
    error_message = "Use the workspace's id, which starts with wrkspc_, not its name."
  }
}

variable "region" {
  description = "Where everything is. Firestore can't be moved afterwards."
  type        = string
  default     = "europe-north2" # Stockholm
}

variable "monthly_budget" {
  description = "Mail me when a month costs this much, in the billing account's currency."
  type        = number
  default     = 100
}

variable "github_repository_id" {
  description = "The repository that may release. The number stays the same if it's renamed, and can't be taken over."
  type        = string
  default     = "1503054504" # gregerhalltorp/gym-log
}
