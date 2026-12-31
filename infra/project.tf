# The project itself is made by hand (docs/google-cloud.md). Here: what's switched on in it.

data "google_project" "this" {}

resource "google_project_service" "on" {
  for_each = toset([
    "artifactregistry.googleapis.com",
    "billingbudgets.googleapis.com",
    "firebaserules.googleapis.com",
    "firestore.googleapis.com",
    "iam.googleapis.com",
    "iamcredentials.googleapis.com",
    "run.googleapis.com",
    "sts.googleapis.com",
  ])

  service            = each.value
  disable_on_destroy = false
}

# What people have saved with their accounts, and counts, answers and usage. If something goes
# wrong it can be read as it was at any minute of the last seven days.
resource "google_firestore_database" "main" {
  name                    = "(default)"
  location_id             = var.region
  type                    = "FIRESTORE_NATIVE"
  delete_protection_state = "DELETE_PROTECTION_ENABLED"

  point_in_time_recovery_enablement = "POINT_IN_TIME_RECOVERY_ENABLED"

  depends_on = [google_project_service.on]
}

# Browsers can ask Firestore directly, without our server. They get nothing: only the server
# reads and writes here, with its own Google account, which these rules don't apply to.
resource "google_firebaserules_ruleset" "closed" {
  source {
    files {
      name    = "firestore.rules"
      content = <<-EOT
        rules_version = '2';
        service cloud.firestore {
          match /databases/{database}/documents {
            match /{document=**} {
              allow read, write: if false;
            }
          }
        }
      EOT
    }
  }

  lifecycle {
    create_before_destroy = true
  }

  depends_on = [google_firestore_database.main]
}

resource "google_firebaserules_release" "firestore" {
  name         = "cloud.firestore"
  ruleset_name = google_firebaserules_ruleset.closed.name
}

# Answers, daily counts, replaced workouts and the marks of deleted accounts say themselves
# when they've expired. Firestore removes them within a day or so.
resource "google_firestore_field" "expires" {
  for_each = toset(["counts", "people", "replaced", "results"])

  database   = google_firestore_database.main.name
  collection = each.value
  field      = "expires"

  ttl_config {}
}

# The server, packed for Cloud Run. Old versions are thrown away.
resource "google_artifact_registry_repository" "server" {
  repository_id = "server"
  location      = var.region
  format        = "DOCKER"

  cleanup_policies {
    id     = "keep-the-newest"
    action = "KEEP"
    most_recent_versions {
      keep_count = 5
    }
  }
  cleanup_policies {
    id     = "delete-the-rest"
    action = "DELETE"
    condition {
      tag_state = "ANY"
    }
  }

  depends_on = [google_project_service.on]
}

# Only warns, by mail to whoever runs the billing account. It stops nothing.
resource "google_billing_budget" "monthly" {
  billing_account = var.billing_account
  display_name    = "Träna"

  budget_filter {
    projects = ["projects/${data.google_project.this.number}"]
    # Count what the credit pays for too, so there's no surprise when it runs out.
    credit_types_treatment = "EXCLUDE_ALL_CREDITS"
  }
  amount {
    specified_amount {
      units = tostring(var.monthly_budget)
    }
  }
  threshold_rules {
    threshold_percent = 0.5
  }
  threshold_rules {
    threshold_percent = 1
  }

  depends_on = [google_project_service.on]
}
