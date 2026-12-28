# Your values go in terraform.tfvars, which git ignores. See terraform.tfvars.example.

variable "project" {
  description = "The Google Cloud project's id."
  type        = string
}

variable "billing_account" {
  description = "The billing account that pays, like 000000-000000-000000."
  type        = string
}

variable "claude" {
  description = "How the server gets in to Claude. Made by hand in the Claude Console, see docs/google-cloud.md. Not secret."
  type = object({
    organization = string
    workspace    = string # wrkspc_…
    account      = string # svac_…
    rule         = string # fdrl_…
  })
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

variable "invited" {
  description = "Who may ask for programs: the addresses they log in to Google with."
  type        = list(string)
}

variable "origins" {
  description = "The addresses the app is served from."
  type        = list(string)
  default     = ["https://gregerhalltorp.github.io"]
}

variable "daily_limit" {
  description = "How many programs or changes a day, for one person and for everybody together."
  type = object({
    per_person = number
    everybody  = number
  })
  default = {
    per_person = 20
    everybody  = 30
  }
}

variable "model" {
  description = "Which Claude to ask."
  type        = string
  default     = "claude-sonnet-5-6"
}
