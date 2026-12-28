# What the release workflow will need. None of it is secret.

output "release_account" {
  value = google_service_account.release.email
}

output "github_provider" {
  value = google_iam_workload_identity_pool_provider.github.name
}

output "server_images" {
  value = "${var.region}-docker.pkg.dev/${var.project}/${google_artifact_registry_repository.server.repository_id}"
}

output "server_url" {
  value = google_cloud_run_v2_service.server.uri
}
