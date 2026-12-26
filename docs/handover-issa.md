# GreenShift hand-over: Partho (Member B) → Issa (Member A)

This note explains what is already built and running, and exactly where your parts plug in.
Everything below is in the repo; nothing lives only on Partho's laptop.

## 1. What is already done (Member B)

| Area | Where | What it does |
|---|---|---|
| API contract | `docs/api-contract.md` | The agreed JSON shapes between the dashboard and the API |
| Mock API | `mock-api/` | Stand-in Job API (FastAPI) that follows the contract with synthetic data; 10 tests |
| Dashboard | `frontend/` | React + Vite app, served by Nginx; forwards `/api/...` to the `api` Service |
| Infrastructure | `infra/terraform/` | GKE zonal cluster (Spot e2-medium, autoscaling 1–3), Artifact Registry, service accounts, keyless GitHub sign-in |
| Kubernetes | `k8s/` | Deployments, Services, HPAs, PostgreSQL, Ingress (one load balancer) |
| Monitoring | `k8s/monitoring/` | Prometheus + Grafana (Helm), GreenShift dashboard, ServiceMonitor for the API |
| CI/CD | `.github/workflows/` | CI: 5 checks on every pull request. Deploy: build → push → deploy → smoke test → auto-rollback |
| Session scripts | `scripts/` | `start.ps1`, `stop.ps1`, `grafana.ps1`, `loadtest.ps1` |
| Evidence | `docs/cost-and-scaling-report.md`, `loadtest/` | Cost decisions and the autoscaling experiment |

## 2. How a request flows

```
Browser → Google load balancer (Ingress) → frontend pods (Nginx, port 8080)
                                               │  /api/...
                                               ▼
                                   api Service :8000 → api pods  ──► postgres Service :5432
                                                                 ──► scheduler Service :5000   (your part)
forecaster CronJob (hourly, your part) ───────────────────────────► postgres
Prometheus ── scrapes /metrics ──► api pods
```

The dashboard only ever calls `/api/...`. **If your API returns the shapes in `docs/api-contract.md`, the dashboard works with no changes.**

## 3. Your parts (Member A)

1. **Job API**: the real version of `mock-api/`, storing jobs in PostgreSQL. It goes in `services/api/`.
2. **Scheduler** (Flask + PuLP): picks region + start time. It goes in `services/scheduler/`.
3. **Forecaster** (CronJob): hourly carbon-intensity forecasts written to PostgreSQL. It goes in `services/forecaster/`.
4. **Database schema** and the **evaluation** against round-robin.

## 4. Rules every service must follow

These are what Kubernetes, the pipeline and monitoring expect:

- **Python 3.12** base image (`python:3.12-slim`), and **run as non-root**: add `USER 10001` in the Dockerfile.
- **Health check**: the API answers `GET /api/health` with 200 and the scheduler answers `GET /health` with 200. Kubernetes probes and the Deploy smoke test use these.
- **Ports**: API on 8000, scheduler on 5000.
- **Metrics** (API, and the scheduler if you like): copy these two lines from `mock-api/main.py`:
  ```python
  from prometheus_fastapi_instrumentator import Instrumentator
  Instrumentator().instrument(app).expose(app, include_in_schema=False)
  ```
  For Flask, use `prometheus-flask-exporter` instead.
- **Database settings come from environment variables**. They are already provided to the API pod; never hard-code them:
  `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` (from the Secret `postgres-credentials`) and `DATABASE_HOST=postgres`, port 5432.
  ```python
  import os
  DB_URL = (f"postgresql://{os.environ['POSTGRES_USER']}:{os.environ['POSTGRES_PASSWORD']}"
            f"@{os.environ.get('DATABASE_HOST', 'localhost')}:5432/{os.environ['POSTGRES_DB']}")
  ```
- **Create tables at start-up** (e.g. SQLAlchemy `create_all`). The cluster, and its database, are deleted at the end of every session to save money, so each session starts with an empty database.
- **Keep everything stateless except PostgreSQL.** Pods run on Spot nodes, which Google can reclaim at any time; Kubernetes restarts them elsewhere.
- **Never commit secrets.** The repo is public.

## 5. Replacing the mock API with yours

1. Create `services/api/` (start by copying `mock-api/`: `main.py`, `requirements.txt`, `Dockerfile`, `test_main.py`) and replace the in-memory storage and the simple `schedule()` with your database code and scheduler calls.
2. **Run it locally** with PostgreSQL. Replace the services in `docker-compose.yml` with:
   ```yaml
   services:
     postgres:
       image: postgres:17-alpine
       environment:
         POSTGRES_USER: greenshift
         POSTGRES_PASSWORD: localdev
         POSTGRES_DB: greenshift
       ports:
         - "5432:5432"
     api:
       build: ./services/api
       ports:
         - "8000:8000"
       environment:
         POSTGRES_USER: greenshift
         POSTGRES_PASSWORD: localdev
         POSTGRES_DB: greenshift
         DATABASE_HOST: postgres
       depends_on:
         - postgres
     frontend:
       build: ./frontend
       ports:
         - "8080:8080"
       environment:
         - API_URL=http://api:8000
       depends_on:
         - api
   ```
   Then run `docker compose up --build` and open http://localhost:8080.
3. **CI** (`.github/workflows/ci.yml`):
   - in the `api` job, change `working-directory: mock-api` and `cache-dependency-path` to `services/api`;
   - in the `docker` job, change `./mock-api` to `./services/api`.
4. **Deploy** (`.github/workflows/deploy.yml`): in *Build and push images*, change `./mock-api` to `./services/api`.
   The image name stays `api`, so **no Kubernetes change is needed**.
5. Branch → pull request → 5 green checks → merge. Deploy builds and pushes it; the next `start.ps1` deploys it, or Deploy rolls it out straight away if the cluster is running.
6. When the real API works, delete `mock-api/` in a separate pull request.

## 6. Adding the scheduler (Flask + PuLP)

1. Code in `services/scheduler/` with a Dockerfile; it serves `POST /schedule` and `GET /health` on port 5000.
2. Save this as `k8s/scheduler.yaml` (checked with kubeconform):
   ```yaml
   apiVersion: apps/v1
   kind: Deployment
   metadata:
     name: scheduler
     labels: { app: scheduler }
   spec:
     replicas: 1
     selector:
       matchLabels: { app: scheduler }
     template:
       metadata:
         labels: { app: scheduler }
       spec:
         securityContext: { runAsNonRoot: true, runAsUser: 10001 }
         containers:
           - name: scheduler
             image: scheduler
             ports:
               - containerPort: 5000
             envFrom:
               - secretRef: { name: postgres-credentials }
             env:
               - name: DATABASE_HOST
                 value: postgres
             resources:
               requests: { cpu: 100m, memory: 128Mi }
               limits: { memory: 256Mi }
             readinessProbe:
               httpGet: { path: /health, port: 5000 }
               periodSeconds: 5
             livenessProbe:
               httpGet: { path: /health, port: 5000 }
               initialDelaySeconds: 10
               periodSeconds: 15
             securityContext: { allowPrivilegeEscalation: false }
   ---
   apiVersion: v1
   kind: Service
   metadata:
     name: scheduler
     labels: { app: scheduler }
   spec:
     selector: { app: scheduler }
     ports:
       - name: http
         port: 5000
         targetPort: 5000
   ```
3. In `k8s/kustomization.yaml`, add `- scheduler.yaml` under `resources:` and add under `images:`:
   ```yaml
     - name: scheduler
       newName: europe-north1-docker.pkg.dev/greenshift-pg6-123456/greenshift/scheduler
       newTag: main
   ```
4. In `deploy.yml`, under *Build and push images*, add:
   ```bash
   docker build -t $REGISTRY/scheduler:$TAG -t $REGISTRY/scheduler:main ./services/scheduler
   docker push --all-tags $REGISTRY/scheduler
   ```
   Also add `kubectl rollout status deployment/scheduler -n greenshift --timeout=180s` to *Deploy*, and `kubectl rollout undo deployment/scheduler -n greenshift` to the rollback step.
5. In `ci.yml`, add a test job for the scheduler (copy the `api` job) and a `docker build ./services/scheduler` line.
6. Your API calls it at `http://scheduler:5000/schedule`.

## 7. Adding the forecaster (CronJob)

1. Code in `services/forecaster/`. It reads the Electricity Maps hourly CSVs (put them in the image, e.g. `services/forecaster/data/`), writes 48-hour forecasts per region to PostgreSQL, then exits.
2. Save this as `k8s/forecaster.yaml` (checked with kubeconform):
   ```yaml
   apiVersion: batch/v1
   kind: CronJob
   metadata:
     name: forecaster
   spec:
     schedule: "0 * * * *"          # every hour, on the hour
     concurrencyPolicy: Forbid       # never run two at once
     successfulJobsHistoryLimit: 3
     failedJobsHistoryLimit: 3
     jobTemplate:
       spec:
         backoffLimit: 2
         template:
           metadata:
             labels: { app: forecaster }
           spec:
             restartPolicy: OnFailure
             securityContext: { runAsNonRoot: true, runAsUser: 10001 }
             containers:
               - name: forecaster
                 image: forecaster
                 envFrom:
                   - secretRef: { name: postgres-credentials }
                 env:
                   - name: DATABASE_HOST
                     value: postgres
                 resources:
                   requests: { cpu: 100m, memory: 256Mi }
                   limits: { memory: 512Mi }
   ```
3. Add `- forecaster.yaml` to `resources:` and a `forecaster` entry to `images:` in `k8s/kustomization.yaml`, the same as the scheduler, plus build and push lines in `deploy.yml` and a build line in `ci.yml`.
4. To run it immediately instead of waiting for the hour:
   `kubectl create job --from=cronjob/forecaster forecaster-now -n greenshift`

## 8. Running a session yourself

**Access first.** Partho adds you to the Google Cloud project once:
```powershell
gcloud projects add-iam-policy-binding greenshift-pg6-123456 --member="user:ISSA_GOOGLE_EMAIL" --role="roles/editor"
```

**Tools**: Git, Docker Desktop, Google Cloud CLI (with `kubectl` and `gke-gcloud-auth-plugin`), Terraform, Helm.
On Windows: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, then `Unblock-File .\scripts\*.ps1`.

**Sign in once**:
```powershell
gcloud auth login
gcloud auth application-default login
gcloud config set project greenshift-pg6-123456
gcloud auth application-default set-quota-project greenshift-pg6-123456
```

**Every session**, from the repo root:
| Command | What it does |
|---|---|
| `.\scripts\start.ps1` | Creates the cluster (about 7 min), deploys the app, installs monitoring (about 3 min) |
| `kubectl get ingress -n greenshift` | Shows the public IP; it changes every session |
| `.\scripts\grafana.ps1` | Opens Grafana at http://localhost:3000 |
| `.\scripts\loadtest.ps1` | 7-minute k6 load test |
| **`.\scripts\stop.ps1`** | **Always run this at the end.** Removes the load balancer and disk, deletes the cluster, and checks nothing is left |

**Budget**: $46 credit in total, about $0.07/hour while the cluster runs, and nothing while it is off.
Only one of us should run `start.ps1` / `stop.ps1` at a time (shared Terraform state). Tell each other in chat before starting a session.

## 9. Git workflow

- One branch per feature (`feature/...`), then a pull request into `main`.
- `main` is protected: the 5 CI checks must pass. **From now on we review each other's pull requests** (set approvals to 1); the review history is evidence of equal contribution.
- Commit from your own GitHub account so your contribution is visible.

## 10. Things that will save you time

- **The mock API keeps jobs in memory**, so with 2+ pods each has its own list. Your real API must store jobs in PostgreSQL.
- **Zone out of capacity** (`GCE_STOCKOUT`): change `zone` in `infra/terraform/variables.tf` (e.g. `europe-north1-c`) and the `$Zone` line in `scripts/start.ps1`.
- **A Spot node disappears** briefly: normal, and the autoscaler replaces it.
- **Nginx restarts once or twice on a brand-new cluster** while internal DNS starts: normal.
- **Grafana stuck on "Logging in…"**: check `kubectl get pods -n monitoring`; Grafana should be 3/3.
- **Evaluation**: keep the same baseline (carbon-unaware round-robin, starting immediately) and emission formula (power × hourly carbon intensity) as the dashboard and `docs/api-contract.md`, so the numbers match.
