# ---------------------------------------------------------------
# GreenShift infrastructure.
# Permanent, free/cheap parts: APIs, Artifact Registry, service accounts,
# GitHub sign-in (Workload Identity Federation).
# Switchable part (costs money while running): the GKE cluster.
#   Turn on:  terraform apply
#   Turn off: terraform apply -var="cluster_on=false"
# ---------------------------------------------------------------

# Turn on the Google Cloud APIs this project needs
resource "google_project_service" "apis" {
  for_each = toset([
    "compute.googleapis.com",
    "container.googleapis.com",
    "artifactregistry.googleapis.com",
    "iam.googleapis.com",
    "iamcredentials.googleapis.com",
    "sts.googleapis.com",
    "cloudresourcemanager.googleapis.com",
  ])
  service            = each.value
  disable_on_destroy = false
}

# ---------- Artifact Registry: where container images are stored ----------
resource "google_artifact_registry_repository" "images" {
  location      = var.region
  repository_id = "greenshift"
  description   = "GreenShift container images"
  format        = "DOCKER"

  # Cost control: keep only the 5 newest versions of each image
  cleanup_policy_dry_run = false
  cleanup_policies {
    id     = "keep-latest-5"
    action = "KEEP"
    most_recent_versions {
      keep_count = 5
    }
  }
  cleanup_policies {
    id     = "delete-older-than-7-days"
    action = "DELETE"
    condition {
      older_than = "604800s"
    }
  }

  depends_on = [google_project_service.apis]
}

# ---------- Service account for the cluster's nodes (least privilege) ----------
resource "google_service_account" "nodes" {
  account_id   = "gke-nodes"
  display_name = "GreenShift GKE nodes"
  depends_on   = [google_project_service.apis]
}

resource "google_project_iam_member" "nodes" {
  for_each = toset([
    "roles/logging.logWriter",
    "roles/monitoring.metricWriter",
    "roles/monitoring.viewer",
    "roles/stackdriver.resourceMetadata.writer",
    "roles/artifactregistry.reader",
  ])
  project = var.project_id
  role    = each.value
  member  = "serviceAccount:${google_service_account.nodes.email}"
}

# ---------- GKE cluster (zonal, so the free tier covers the management fee) ----------
resource "google_container_cluster" "gke" {
  count    = var.cluster_on ? 1 : 0
  name     = "greenshift"
  location = var.zone

  # We manage our own node pool below, so remove the default one
  initial_node_count  = 0     # no default node pool; our Spot pool is the only one
  deletion_protection = false # lets Terraform delete the cluster after each session

  release_channel {
    channel = "REGULAR"
  }

  workload_identity_config {
    workload_pool = "${var.project_id}.svc.id.goog"
  }

  # Cost control: only system metrics; we run our own Prometheus + Grafana
  monitoring_config {
    enable_components = ["SYSTEM_COMPONENTS"]
    managed_prometheus {
      enabled = false
    }
  }

  depends_on = [google_project_service.apis]
}

# ---------- Node pool: small Spot VMs with autoscaling ----------
resource "google_container_node_pool" "spot" {
  count    = var.cluster_on ? 1 : 0
  name     = "spot-pool"
  cluster  = google_container_cluster.gke[0].id
  location = var.zone

  initial_node_count = 2
  autoscaling {
    min_node_count = var.min_nodes
    max_node_count = var.max_nodes
  }

  management {
    auto_repair  = true
    auto_upgrade = true
  }

  node_config {
    machine_type    = var.machine_type
    spot            = true          # much cheaper; Google can reclaim nodes, Kubernetes reschedules pods
    disk_size_gb    = 30            # default is 100 GB
    disk_type       = "pd-standard" # cheapest disk type
    service_account = google_service_account.nodes.email
    oauth_scopes    = ["https://www.googleapis.com/auth/cloud-platform"]
    labels          = { app = "greenshift" }

    workload_metadata_config {
      mode = "GKE_METADATA"
    }
  }
}

# ---------- GitHub Actions sign-in without stored keys (used in Step 7) ----------
resource "google_service_account" "deployer" {
  account_id   = "github-deployer"
  display_name = "GitHub Actions deployer"
  depends_on   = [google_project_service.apis]
}

resource "google_project_iam_member" "deployer" {
  for_each = toset([
    "roles/artifactregistry.writer",
    "roles/container.developer",
  ])
  project = var.project_id
  role    = each.value
  member  = "serviceAccount:${google_service_account.deployer.email}"
}

resource "google_iam_workload_identity_pool" "github" {
  workload_identity_pool_id = "github"
  display_name              = "GitHub Actions"
  depends_on                = [google_project_service.apis]
}

resource "google_iam_workload_identity_pool_provider" "github" {
  workload_identity_pool_id          = google_iam_workload_identity_pool.github.workload_identity_pool_id
  workload_identity_pool_provider_id = "github-oidc"
  display_name                       = "GitHub OIDC"

  attribute_mapping = {
    "google.subject"       = "assertion.sub"
    "attribute.repository" = "assertion.repository"
    "attribute.ref"        = "assertion.ref"
  }
  # Only workflows from our repository may sign in
  attribute_condition = "assertion.repository == \"${var.github_repo}\""

  oidc {
    issuer_uri = "https://token.actions.githubusercontent.com"
  }
}

resource "google_service_account_iam_member" "github_can_act_as_deployer" {
  service_account_id = google_service_account.deployer.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.github.name}/attribute.repository/${var.github_repo}"
}
