# Who may do what. Nobody here has a key or a password: Google and GitHub vouch for them.

# The server, while it runs.
resource "google_service_account" "server" {
  account_id   = "server"
  display_name = "The server"

  depends_on = [google_project_service.on]
}

resource "google_project_iam_member" "server_data" {
  project = var.project
  role    = "roles/datastore.user" # read and write in Firestore
  member  = google_service_account.server.member
}

# Deleting an account removes the login too. This is all the server may do with logins: it
# can't read or change them.
resource "google_project_iam_custom_role" "delete_logins" {
  role_id     = "deleteLogins"
  title       = "Delete logins"
  permissions = ["firebaseauth.users.delete"]

  depends_on = [google_project_service.on]
}

resource "google_project_iam_member" "server_delete_logins" {
  project = var.project
  role    = google_project_iam_custom_role.delete_logins.name
  member  = google_service_account.server.member
}

# The release workflow on GitHub.
resource "google_service_account" "release" {
  account_id   = "release"
  display_name = "Releases from GitHub"

  depends_on = [google_project_service.on]
}

resource "google_artifact_registry_repository_iam_member" "release_upload" {
  location   = google_artifact_registry_repository.server.location
  repository = google_artifact_registry_repository.server.name
  role       = "roles/artifactregistry.writer"
  member     = google_service_account.release.member
}

resource "google_project_iam_member" "release_deploy" {
  project = var.project
  role    = "roles/run.developer"
  member  = google_service_account.release.member
}

# Releasing something that runs as the server takes permission to act as the server.
resource "google_service_account_iam_member" "release_as_server" {
  service_account_id = google_service_account.server.name
  role               = "roles/iam.serviceAccountUser"
  member             = google_service_account.release.member
}

# Google trusts what GitHub says about its workflows, but only for our repository's main branch.
resource "google_iam_workload_identity_pool" "github" {
  workload_identity_pool_id = "github"
  display_name              = "GitHub"

  depends_on = [google_project_service.on]
}

resource "google_iam_workload_identity_pool_provider" "github" {
  workload_identity_pool_id          = google_iam_workload_identity_pool.github.workload_identity_pool_id
  workload_identity_pool_provider_id = "github"
  display_name                       = "GitHub Actions"

  attribute_mapping = {
    "google.subject"          = "assertion.sub"
    "attribute.repository_id" = "assertion.repository_id"
  }
  attribute_condition = "assertion.repository_id == '${var.github_repository_id}' && assertion.ref == 'refs/heads/main'"

  oidc {
    issuer_uri = "https://token.actions.githubusercontent.com"
  }
}

resource "google_service_account_iam_member" "github_is_release" {
  service_account_id = google_service_account.release.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.github.name}/attribute.repository_id/${var.github_repository_id}"
}
