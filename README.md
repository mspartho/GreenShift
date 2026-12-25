# GreenShift
Carbon-aware workload scheduler on Google Kubernetes Engine.
INM429 Cloud Computing, group PG-6.

| Folder | Contents | Owner |
|---|---|---|
| frontend/ | React dashboard | Partho |
| mock-api/ | Fake API used until the backend is ready | Partho |
| infra/terraform/ | GKE cluster, Artifact Registry | Partho |
| k8s/ | Kubernetes manifests | Partho |
| .github/workflows/ | CI/CD pipeline | Partho |
| services/api/ | Job API (FastAPI) | Issa |
| services/scheduler/ | Scheduler (Flask + PuLP) | Issa |
| services/forecaster/ | Forecaster CronJob | Issa |
| docs/ | API contract and reports | Both |