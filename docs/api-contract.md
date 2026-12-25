# GreenShift API contract

This is the agreement between the dashboard (frontend) and the Job API (backend).
The mock API in `mock-api/` follows it exactly; the real API in `services/api/` must return the same shapes.
Live, clickable docs: run the API and open `http://localhost:8000/docs`.

**Rules**
- All paths start with `/api`. JSON in and out.
- Times are ISO 8601 in UTC, e.g. `2026-12-26T10:00:00Z`.
- Carbon intensity is in **gCO2/kWh**; emissions are in **grams of CO2**.
- Validation errors return **422**; unknown ids return **404**.

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Liveness check for Kubernetes. Returns `{"status": "ok"}` |
| GET | `/api/regions` | The 5 regions GreenShift can use |
| GET | `/api/forecasts?region=&hours=` | Hourly carbon-intensity forecast (default: all regions, 48 h) |
| POST | `/api/jobs` | Submit a job; returns the job with the scheduling decision |
| GET | `/api/jobs` | All jobs, newest first |
| GET | `/api/jobs/{id}` | One job |
| GET | `/api/stats` | Totals for the dashboard |

## Shapes

**Region**
```json
{ "id": "europe-north1", "name": "Finland", "eu": true }
```

**ForecastPoint**
```json
{ "region": "europe-west2", "timestamp": "2026-12-25T21:00:00Z", "intensity": 158.2 }
```

**JobCreate** (request body for `POST /api/jobs`)
```json
{
  "name": "nightly-etl",        // 1-60 characters
  "cpu_cores": 2,               // > 0 and <= 16
  "memory_gb": 4,               // > 0 and <= 64
  "duration_hours": 3,          // 1-24
  "deadline": "2026-12-26T18:00:00Z",
  "policy": "all"               // "all" or "eu_only"
}
```

**Job** (response)
```json
{
  "id": "3f9a1c2b",
  "name": "nightly-etl",
  "cpu_cores": 2, "memory_gb": 4, "duration_hours": 3,
  "deadline": "2026-12-26T18:00:00Z",
  "policy": "all",
  "status": "scheduled",        // "scheduled" | "running" | "completed"
  "created_at": "2026-12-25T21:05:12Z",
  "decision": {
    "region": "europe-north1",
    "region_name": "Finland",
    "start_time": "2026-12-26T10:00:00Z",
    "end_time": "2026-12-26T13:00:00Z",
    "avg_intensity": 74.3,
    "estimated_emissions_g": 6.69,
    "baseline_region": "europe-west2",
    "baseline_emissions_g": 17.04,
    "co2_saved_g": 10.35,
    "saved_percent": 60.7,
    "eligible_regions": ["europe-north1", "europe-west1", "europe-west2", "europe-west4", "us-central1"]
  }
}
```
`baseline_*` is the carbon-unaware round-robin choice, starting immediately (as in Zanotto et al.).

**Stats**
```json
{
  "total_jobs": 3,
  "total_emissions_g": 46.24,
  "total_baseline_g": 82.34,
  "total_co2_saved_g": 36.1,
  "avg_saved_percent": 43.8,
  "jobs_by_region": { "europe-north1": 2, "europe-west1": 1 }
}
```
