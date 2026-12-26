output "registry_url" {
  description = "Push images here"
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.images.repository_id}"
}

output "get_credentials_command" {
  description = "Run this to point kubectl at the cluster"
  value       = var.cluster_on ? "gcloud container clusters get-credentials greenshift --zone ${var.zone} --project ${var.project_id}" : "cluster is off"
}

output "workload_identity_provider" {
  description = "For GitHub Actions (Step 7)"
  value       = google_iam_workload_identity_pool_provider.github.name
}

output "deployer_service_account" {
  description = "For GitHub Actions (Step 7)"
  value       = google_service_account.deployer.email
}
