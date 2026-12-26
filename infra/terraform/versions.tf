terraform {
  required_version = ">= 1.6"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 8.0"
    }
  }

  # State is kept in a versioned Cloud Storage bucket (created once with gcloud),
  # so it is never lost, both members can use it, and old versions can be restored.
  backend "gcs" {
    bucket = "greenshift-pg6-123456-tfstate"
    prefix = "terraform/state"
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}
