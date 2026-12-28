# The server's access to Claude, without an API key: Google signs a note saying "this is the
# server", and Claude's API swaps it for a pass that lasts ten minutes.

# Its own workspace, so its cost and its spending limit are separate from everything else.
resource "anthropic_workspace" "gym_log" {
  name = "gym-log"
}

resource "anthropic_service_account" "server" {
  name        = "gym-log-server"
  description = "The Gym log server on Cloud Run."

  # A new name means a new account, and the old one can't go while the rule points to it.
  lifecycle {
    create_before_destroy = true
  }
}

resource "anthropic_workspace_service_account" "server" {
  workspace_id       = anthropic_workspace.gym_log.id
  service_account_id = anthropic_service_account.server.id
  workspace_role     = "workspace_developer"
}

resource "anthropic_federation_issuer" "google" {
  name       = "google"
  issuer_url = "https://accounts.google.com"
}

resource "anthropic_federation_rule" "server" {
  name      = "gym-log-server"
  issuer_id = anthropic_federation_issuer.google.id

  # Exactly our server. The number (sub) is never reused, not even if the account is made again.
  match = {
    audience = "https://api.anthropic.com"
    claims = {
      sub   = google_service_account.server.unique_id
      email = google_service_account.server.email
    }
  }
  target = {
    service_account = { service_account_id = anthropic_service_account.server.id }
  }

  workspace_id           = anthropic_workspace.gym_log.id
  oauth_scope            = "workspace:inference" # may ask Claude questions, nothing else
  token_lifetime_seconds = 600
}
