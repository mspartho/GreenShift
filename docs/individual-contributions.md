# Individual contributions: group PG-6

INM429 Cloud Computing. Project: GreenShift, a carbon-aware workload scheduler on Google Kubernetes Engine.

| Member | Student ID | Role | Contribution |
|---|---|---|---|
| Abdullahi Issa (Member A) | 260056886 | Backend design, system architecture and DevOps planning | **50%** |
| Md Abdullah All Mamun Partho (Member B) | 260047277 | Cloud integration design, deployment workflow and front-end design | **50%** |

Both members agreed this split before starting the implementation. Each member's work is visible in the repository history (commits and pull requests under their own GitHub account) and in their own narration in the demo video.

---

## Member B: Md Abdullah All Mamun Partho (50%)

**Role: implemented the cloud integration design and the deployment workflow, and designed the front-end.**

### Cloud integration design
- Wrote the **Terraform** configuration (`infra/terraform/`) that creates the whole Google Cloud setup:
  - a zonal GKE cluster with an autoscaling Spot node pool (1–3 nodes);
  - an Artifact Registry repository with an image cleanup policy;
  - least-privilege service accounts;
  - Workload Identity Federation, so GitHub Actions can deploy without stored keys.
- Designed the **cost controls**:
  - Spot VMs and a free-tier zonal cluster;
  - 30 GB standard disks and a single load balancer;
  - PostgreSQL inside the cluster instead of Cloud SQL;
  - the cluster switched off between sessions;
  - budget alerts on the $46 credit.
- Chose the **europe-north1** region for its low-carbon grid, and handled a zone capacity stockout by changing zones in Terraform.
- Set up **monitoring**: Prometheus and Grafana (kube-prometheus-stack via Helm), a ServiceMonitor for the API, and a custom GreenShift Grafana dashboard. Diagnosed and fixed Grafana running out of memory and a missing Service label.

### Deployment workflow
- **Containerised** the front-end (multi-stage build, non-root Nginx, health check, gzip, same-origin API proxy) and the API.
- Wrote the **Kubernetes manifests** (`k8s/`):
  - Deployments with health checks and resource limits;
  - Horizontal Pod Autoscalers;
  - a PodDisruptionBudget;
  - a PostgreSQL StatefulSet whose disk is deleted with the app;
  - a single Ingress with a custom health check.
- Built the **CI/CD pipelines** (`.github/workflows/`):
  - CI runs 5 checks on every pull request: front-end lint and build, API tests, manifest validation, Terraform validation and Docker builds.
  - Deploy builds commit-tagged images, pushes them, deploys, runs a smoke test and **rolls back automatically** on failure, with manual rollback to any earlier image.
- Set up **branch protection** on `main` (pull requests and passing checks required).
- Wrote the **session scripts** `start.ps1`, `stop.ps1`, `grafana.ps1` and `loadtest.ps1`, which start, stop and verify a session safely.
- Demonstrated a **rolling update with no downtime**, **pod self-healing** and **autoscaling under a k6 load test**.

### Front-end design
- Designed and built the **React + Vite dashboard** (`frontend/`): job submission form, scheduling decision, headline numbers, 48-hour carbon forecast chart, per-job comparison with round-robin, and jobs table.
- Justified the design with Nielsen's heuristics, WCAG 2.2 and comparisons with alternative frameworks (`docs/frontend-design.md`).

### Supporting work
- Wrote the **API contract** (`docs/api-contract.md`) and a **mock API** with automated tests, so the front-end and pipeline could be built and tested before the backend was ready.
- Wrote the **cost and scaling report** (`docs/cost-and-scaling-report.md`) and the **hand-over note** for Member A (`docs/handover-issa.md`).
- Proposal: wrote the beneficiaries and risks sections and produced the block diagram.

### Evidence
- Pull requests: https://github.com/mspartho/GreenShift/pulls?q=is%3Apr+author%3Amspartho
- Folders: `frontend/`, `mock-api/`, `infra/terraform/`, `k8s/`, `.github/workflows/`, `scripts/`, `loadtest/`
- Demo video: [FILL: timestamps of the segments Partho narrates]

---

## Member A: Abdullahi Issa (50%)

**Role: handled the backend design, system architecture and DevOps planning.**

> [Issa to complete: describe your work in the same way, with evidence links.]

Planned scope, as agreed:
- **Job API** (`services/api/`): the production FastAPI service that stores jobs in PostgreSQL, following `docs/api-contract.md`.
- **Carbon-aware scheduler** (`services/scheduler/`, Flask + PuLP): the binary integer programme that chooses region and start time under deadline and policy constraints, as in Zanotto *et al.*
- **Forecaster** (`services/forecaster/`): the hourly CronJob that produces 48-hour carbon-intensity forecasts from Electricity Maps data.
- **Database schema** and **evaluation** of GreenShift against the round-robin baseline.
- **System architecture and DevOps planning**: [FILL].
- Proposal: wrote the introduction, problem and methodology sections.

### Evidence
- Pull requests: https://github.com/mspartho/GreenShift/pulls?q=is%3Apr+author%3A[ISSA_GITHUB_USERNAME]
- Demo video: [FILL]

---

## Shared work
- Project proposal and presentation.
- Reviewing each other's pull requests (one approval required on `main`).
- Integration testing of the front-end, API, scheduler and forecaster on GKE.
- Demo video, with each member presenting their own parts.

## Use of generative AI
Both members used generative AI tools as declared in the submission's GenAI statement. Member B used Claude (Anthropic) as a step-by-step learning and coding assistant for the work above; all code was run, tested and reviewed by the members.
