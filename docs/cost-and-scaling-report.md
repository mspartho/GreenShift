# GreenShift: cost and scaling evidence

Author: Md Abdullah All Mamun Partho (cloud integration, deployment workflow, front-end)
Group PG-6, INM429 Cloud Computing

> Fill in every **[FILL]** with your own measurements and screenshots, and delete this note.

## 1. Budget and goal
- Credit available: **$46** (Google Cloud education billing account).
- Goal: build, demonstrate and record GreenShift on GKE for well under that amount.
- Budget alerts: $46 budget, alerts at 10/25/50/75/90%, credits excluded so the alerts show real usage.

## 2. Cost decisions

| Decision | Alternative considered | Why (evidence) | Effect |
|---|---|---|---|
| **Zonal GKE Standard cluster** | Regional cluster, Autopilot | The GKE free tier gives $74.40/month of credit per billing account, enough for one zonal or Autopilot cluster [1] | Cluster management fee: $0 |
| **Spot e2-medium nodes** | On-demand e2-medium | Spot VMs are up to 91% cheaper than on-demand prices [2]; our pods are stateless or can restart | [FILL: hourly price of Spot vs on-demand from the pricing page] |
| **Cluster autoscaler: 1–3 nodes** | Fixed 3 nodes | Adds nodes only under load | [FILL: nodes during idle vs load test, from Grafana] |
| **Horizontal Pod Autoscaler on the API and dashboard** | Fixed replica count | Pods scale with CPU use; see section 4 | [FILL] |
| **30 GB standard disks** | 100 GB balanced (GKE default) | Smaller and cheaper disk type | ~70% less disk per node |
| **One Ingress load balancer** | One LoadBalancer Service per app | Up to 5 forwarding rules share one $0.025/hour price [3]; Nginx forwards `/api` internally | One forwarding rule |
| **PostgreSQL inside the cluster** | Cloud SQL | No always-on managed instance to pay for | [FILL: Cloud SQL smallest instance price, for comparison] |
| **Grafana via `kubectl port-forward`** | Public load balancer for Grafana | No second load balancer, and Grafana is not exposed to the internet | $0 extra |
| **Cluster switched off between sessions** (`start.ps1` / `stop.ps1`) | Running 24/7 | Pay only for the hours used; `stop.ps1` removes the load balancer and disk first so nothing is left behind | [FILL: hours used] |
| **Artifact Registry cleanup policy** | Keep every image | Keeps the 5 newest versions | Storage stays tiny |
| **Region europe-north1 (Finland)** | europe-west2 (London) | Low-carbon grid [4], which fits the project's aim | [FILL: CFE% / grid intensity from [4]] |

## 3. Measured cost
| Session | Date | Hours cluster ran | Cost (Billing → Reports) |
|---|---|---|---|
| 1 | 25–26 Dec 2026 | [FILL] | [FILL] |
| 2 | [FILL] | [FILL] | [FILL] |
| **Total** | | [FILL] | **[FILL] of $46** |

Screenshot: Billing → Reports, grouped by service. [FILL]

## 4. Scaling experiment (k6 load test)
- Tool: k6, run in Docker by `scripts/loadtest.ps1` against the public load balancer.
- Profile: 1 min warm-up to 20 users, 2 min ramp to 60 users, 3 min hold, 1 min ramp down.
- Each user requests `/api/forecasts` and `/api/stats`, then waits 0.5 s.
- API HPA: 1–4 pods, target 60% CPU (requests: 100m CPU per pod).

| Measurement | Result |
|---|---|
| Total requests | [FILL from loadtest/results.txt] |
| Requests per second (peak) | [FILL from Grafana] |
| Error rate | [FILL] |
| p95 latency | [FILL] |
| API pods: before → peak → after | [FILL] → [FILL] → [FILL] |
| Time to scale out | [FILL] |
| Nodes: before → peak | [FILL] → [FILL] |

Screenshots: the Grafana "GreenShift" dashboard during the test, and `kubectl get hpa -n greenshift --watch`. [FILL]

## 5. Problems met and how they were solved
| Problem | Fix |
|---|---|
| `GCE_STOCKOUT`: zone europe-north1-a had no capacity | Changed one Terraform variable to europe-north1-b, and created the cluster without a default node pool |
| Spot node reclaimed shortly after creation | The node pool's managed instance group recreated it automatically; no action needed |
| Nginx restarted on a new cluster (API DNS name not ready yet) | Kubernetes restarted the container until it worked; documented as self-healing |
| Risk of an orphaned load balancer or disk when deleting the cluster | `stop.ps1` deletes the app first, then the cluster, then lists leftovers |

## References
[1] Google Cloud, "Google Kubernetes Engine pricing." [Online]. Available: https://cloud.google.com/kubernetes-engine/pricing
[2] Google Cloud, "Spot VMs pricing." [Online]. Available: https://cloud.google.com/spot-vms/pricing
[3] Google Cloud, "Cloud Load Balancing pricing." [Online]. Available: https://cloud.google.com/load-balancing/pricing
[4] Google Cloud, "Carbon free energy for Google Cloud regions." [Online]. Available: https://cloud.google.com/sustainability/region-carbon
