# The server itself. Terraform decides everything around it; which version runs is decided
# by the release workflow (.github/workflows/release.yml).

resource "google_cloud_run_v2_service" "server" {
  name                = "server"
  location            = var.region
  deletion_protection = false # it holds no data, and can be made again

  template {
    service_account = google_service_account.server.email
    timeout         = "300s"

    # Off when nobody uses it, and never more than one: a mistake can't multiply. One is
    # plenty, since it mostly waits for Claude.
    scaling {
      min_instance_count = 0
      max_instance_count = 1
    }

    containers {
      # Google's example, until the first release.
      image = "us-docker.pkg.dev/cloudrun/container/hello"

      resources {
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
      }

      dynamic "env" {
        for_each = {
          PROJECT             = var.project
          INVITED             = join(",", var.invited)
          ORIGINS             = join(",", var.origins)
          PER_PERSON          = var.daily_limit.per_person
          EVERYBODY           = var.daily_limit.everybody
          MODEL               = var.model
          CLAUDE_ORGANIZATION = var.claude.organization
          CLAUDE_WORKSPACE    = var.claude.workspace
          CLAUDE_ACCOUNT      = var.claude.account
          CLAUDE_RULE         = var.claude.rule
        }
        content {
          name  = env.key
          value = env.value
        }
      }
    }
  }

  # What a release changes. Not the version's name (`revision`), though a release sets that too:
  # a changed template under the same name is refused ("different configuration already exists").
  # So a plan after a release says that the name goes away; Google then makes a new one.
  lifecycle {
    ignore_changes = [
      client,
      client_version,
      template[0].containers[0].image,
      template[0].labels,
      traffic,
    ]
  }

  depends_on = [google_project_service.on]
}

# Anyone may knock; the server itself decides who gets in.
resource "google_cloud_run_v2_service_iam_member" "anyone" {
  name     = google_cloud_run_v2_service.server.name
  location = google_cloud_run_v2_service.server.location
  role     = "roles/run.invoker"
  member   = "allUsers"
}
