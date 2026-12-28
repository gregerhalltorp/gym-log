# The server's access to Claude, without an API key: Google signs a note saying "this is the
# server", and Claude's API swaps it for a pass that lasts ten minutes.

# The workspace is made by hand in the Claude Console: Claude's API doesn't let an individual
# organization create one. It's separate so that its cost and spending limit are too.

resource "anthropic_service_account" "server" {
  name        = "trana-server"
  description = "The Träna server on Cloud Run."

  # A new name means a new account, and the old one can't go while the rule points to it.
  lifecycle {
    create_before_destroy = true
  }
}

resource "anthropic_workspace_service_account" "server" {
  workspace_id       = var.claude_workspace
  service_account_id = anthropic_service_account.server.id
  workspace_role     = "workspace_developer"
}

resource "anthropic_federation_issuer" "google" {
  name       = "google"
  issuer_url = "https://accounts.google.com"
}

resource "anthropic_federation_rule" "server" {
  name      = "trana-server"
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

  workspace_id           = var.claude_workspace
  oauth_scope            = "workspace:inference" # may ask Claude questions, nothing else
  token_lifetime_seconds = 600
}
