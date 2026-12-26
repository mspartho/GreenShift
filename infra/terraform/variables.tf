variable "project_id" {
  description = "Google Cloud project ID"
  type        = string
  default     = "greenshift-pg6-123456"
}

variable "region" {
  description = "Region for the registry and cluster. europe-north1 (Finland) has a very low-carbon grid."
  type        = string
  default     = "europe-north1"
}

variable "zone" {
  description = "Single zone for the cluster. A zonal cluster's management fee is covered by the GKE free tier."
  type        = string
  default     = "europe-north1-b"
}

variable "cluster_on" {
  description = "true = create the GKE cluster; false = delete it to stop paying for nodes and the load balancer"
  type        = bool
  default     = true
}

variable "machine_type" {
  description = "Node size. e2-medium = 2 shared vCPUs, 4 GB RAM."
  type        = string
  default     = "e2-medium"
}

variable "min_nodes" {
  type    = number
  default = 1
}

variable "max_nodes" {
  type    = number
  default = 3
}

variable "github_repo" {
  description = "GitHub repository allowed to deploy (owner/name)"
  type        = string
  default     = "mspartho/GreenShift"
}
