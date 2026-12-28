# Everything Gym log has in Google Cloud, and its access to Claude.
# How to use it: docs/google-cloud.md

terraform {
  required_version = ">= 1.11"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 7.0"
    }
    anthropic = {
      source  = "anthropics/anthropic"
      version = "~> 0.5.1" # beta: a new 0.x may change things
    }
  }

  # What Terraform knows about is kept in a bucket. Its name is given to
  # "terraform init", since it can't be a variable.
  backend "gcs" {
    prefix = "gym-log"
  }
}

provider "google" {
  project = var.project
  region  = var.region

  # Count our calls on this project, also those to services that aren't in a project.
  user_project_override = true
  billing_project       = var.project
}

provider "anthropic" {
  organization_id = var.claude_organization
}
