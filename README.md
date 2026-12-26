# GreenShift

**A carbon-aware workload scheduler on Google Kubernetes Engine.**
Users submit compute jobs; GreenShift runs each one in the Google Cloud region and at the hour with the lowest forecast carbon intensity that still meets its deadline, then shows the CO₂ saved compared with a carbon-unaware round-robin scheduler.

INM429 Cloud Computing, City St George's, University of London, group PG-6.
Based on: M. Zanotto *et al.*, "A user-centric Kubernetes-based architecture for green cloud computing," [arXiv:2509.13325](https://arxiv.org/abs/2509.13325), 2025.

[![Deploy](https://github.com/mspartho/GreenShift/actions/workflows/deploy.yml/badge.svg)](https://github.com/mspartho/GreenShift/actions/workflows/deploy.yml)

## Architecture

![GreenShift architecture](docs/images/architecture.png)

*Target architecture from the proposal. The scheduler, the forecaster and the real Job API are Member A's part. Until they are ready, `mock-api/` stands in for the API. HTTPS is planned.*

```
Browser → Google load balancer (Ingress) → frontend pods (Nginx) ── /api ──► api pods ──► PostgreSQL
                                                                             └─► scheduler, forecaster (Member A)
Prometheus ── scrapes ──► api /metrics          Grafana ◄── kubectl port-forward (private)
GitHub Actions ── keyless sign-in ──► Artifact Registry ──► GKE
```

## Tech stack

| Layer | Technology |
|---|---|
| Front-end | React + Vite, Recharts, served by Nginx (non-root) |
| API | Python 3.12, FastAPI (mock now; real API by Member A) |
| Scheduler / forecaster | Flask + PuLP; Kubernetes CronJob (Member A) |
| Database | PostgreSQL 17 (StatefulSet inside the cluster) |
| Cloud | Google Cloud: GKE (zonal, Spot nodes), Artifact Registry, Cloud Load Balancing, IAM, Workload Identity Federation |
| Infrastructure as code | Terraform (state in a versioned Cloud Storage bucket) |
| CI/CD | GitHub Actions |
| Monitoring and testing | Prometheus + Grafana (kube-prometheus-stack via Helm), k6 load tests, pytest |

## Repository layout

| Folder | Contents | Owner |
|---|---|---|
| `frontend/` | React dashboard, Dockerfile, Nginx config | Partho |
| `mock-api/` | Stand-in API that follows the contract, with tests | Partho |
| `infra/terraform/` | GKE cluster, Artifact Registry, service accounts, GitHub sign-in | Partho |
| `k8s/` | Kubernetes manifests (Kustomize); `k8s/monitoring/` for Prometheus + Grafana | Partho |
| `.github/workflows/` | CI (5 checks) and Deploy pipelines | Partho |
| `scripts/` | `start.ps1`, `stop.ps1`, `grafana.ps1`, `loadtest.ps1` | Partho |
| `loadtest/` | k6 load test and results | Partho |
| `services/api/`, `services/scheduler/`, `services/forecaster/` | Real Job API, scheduler, forecaster | Issa |
| `docs/` | API contract, design notes, reports, hand-over, contributions | Both |

## Cloud computing features demonstrated

| Feature | Where |
|---|---|
| Containers and microservices | Each component is its own container and Kubernetes Deployment |
| Elastic scaling | Horizontal Pod Autoscalers (API 1–4 pods, front-end 2–4); GKE cluster autoscaler (1–3 nodes) |
| Load balancing | Google Cloud HTTP load balancer via Ingress; Kubernetes Services spread traffic across pods |
| Fault tolerance | Multiple replicas, health checks, self-healing pods, PodDisruptionBudget, Spot reclaims handled automatically |
| Infrastructure as code | Terraform creates and deletes the whole cluster with one command |
| CI/CD | Pull-request checks, automatic build/push/deploy, smoke test and automatic rollback |
| Observability | Prometheus metrics, GreenShift Grafana dashboard |
| Security | Non-root containers, keyless CI sign-in, least-privilege service accounts, secrets kept out of git |
| Cost control | Spot nodes, free-tier zonal cluster, one load balancer, small disks, cluster off between sessions; see [cost report](docs/cost-and-scaling-report.md) |

## Run it locally

Needs Docker Desktop.
```powershell
docker compose up --build
```
- Dashboard: http://localhost:8080
- API docs: http://localhost:8000/docs

## Run it on Google Cloud

Needs: Google Cloud CLI (with `kubectl` and `gke-gcloud-auth-plugin`), Terraform, Helm, Docker, and access to the project.

```powershell
.\scripts\start.ps1          # create cluster (~7 min), deploy app, install monitoring (~3 min)
kubectl get ingress -n greenshift   # public IP (changes every session)
.\scripts\grafana.ps1        # Grafana at http://localhost:3000
.\scripts\loadtest.ps1       # 7-minute k6 load test
.\scripts\stop.ps1           # ALWAYS run at the end: removes everything that costs money
```

## CI/CD

- **CI** (every pull request): front-end lint and build, API tests, Kubernetes manifest validation, Terraform format and validate, Docker builds. All 5 must pass before merging into `main`.
- **Deploy** (every merge to `main`): keyless sign-in to Google Cloud → build images tagged with the commit ID → push to Artifact Registry → deploy (if the cluster is on) → smoke test → automatic rollback on failure.
- **Manual rollback**: Actions → Deploy → Run workflow → enter an older image tag.

## Documents

- [API contract](docs/api-contract.md)
- [Front-end design decisions](docs/frontend-design.md)
- [Cost and scaling report](docs/cost-and-scaling-report.md)
- [Hand-over note for Member A](docs/handover-issa.md)
- [Individual contributions](docs/individual-contributions.md)

## Team

| Member | Role | Share |
|---|---|---|
| Abdullahi Issa (Member A) | Backend design, system architecture, DevOps planning | 50% |
| Md Abdullah All Mamun Partho (Member B) | Cloud integration design, deployment workflow, front-end | 50% |

## Use of generative AI

Generative AI (Claude, by Anthropic) was used as a learning and coding assistant while building this project, as declared in our submission. All code was run, tested and reviewed by the team.
