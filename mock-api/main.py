"""
GreenShift mock API.

A stand-in for the real Job API (services/api) so the dashboard and the
deployment pipeline can be built before the backend is ready.
It follows docs/api-contract.md exactly. All carbon numbers are SYNTHETIC.
Live API docs: http://localhost:8000/docs
"""
import math
import random
import uuid
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import FastAPI, HTTPException
from prometheus_fastapi_instrumentator import Instrumentator
from pydantic import BaseModel, Field

app = FastAPI(title="GreenShift API (mock)", version="0.1.0")

# Prometheus metrics (request count, latency) at /metrics.
# Only reachable inside the cluster: Nginx forwards /api/... and nothing else.
Instrumentator().instrument(app).expose(app, include_in_schema=False)

# The five Google Cloud regions from the proposal (numbers are made up).
# base = typical intensity (gCO2/kWh); wind = how much it swings with the weather.
REGIONS = [
    {"id": "europe-north1", "name": "Finland", "eu": True, "base": 120, "wind": 0.45, "phase": 0.0},
    {"id": "europe-west1", "name": "Belgium", "eu": True, "base": 150, "wind": 0.30, "phase": 2.1},
    {"id": "europe-west2", "name": "London", "eu": False, "base": 170, "wind": 0.45, "phase": 4.2},
    {"id": "europe-west4", "name": "Netherlands", "eu": True, "base": 280, "wind": 0.30, "phase": 1.0},
    {"id": "us-central1", "name": "Iowa", "eu": False, "base": 410, "wind": 0.20, "phase": 3.0},
]
REGION_BY_ID = {r["id"]: r for r in REGIONS}
HORIZON_HOURS = 48          # forecasts cover the next 48 hours
WATTS_PER_CPU = 10.0        # simple power model used for emission estimates
WATTS_PER_GB = 0.4


# ---------- data shapes (these ARE the contract) ----------
class Region(BaseModel):
    id: str
    name: str
    eu: bool


class ForecastPoint(BaseModel):
    region: str
    timestamp: datetime
    intensity: float = Field(description="gCO2 per kWh")


class JobCreate(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    cpu_cores: float = Field(gt=0, le=16)
    memory_gb: float = Field(gt=0, le=64)
    duration_hours: int = Field(ge=1, le=24)
    deadline: datetime
    policy: Literal["all", "eu_only"] = "all"


class Decision(BaseModel):
    region: str
    region_name: str
    start_time: datetime
    end_time: datetime
    avg_intensity: float
    estimated_emissions_g: float
    baseline_region: str
    baseline_emissions_g: float
    co2_saved_g: float
    saved_percent: float
    eligible_regions: list[str]


class Job(BaseModel):
    id: str
    name: str
    cpu_cores: float
    memory_gb: float
    duration_hours: int
    deadline: datetime
    policy: str
    status: Literal["scheduled", "running", "completed"]
    created_at: datetime
    decision: Decision


class Stats(BaseModel):
    total_jobs: int
    total_emissions_g: float
    total_baseline_g: float
    total_co2_saved_g: float
    avg_saved_percent: float
    jobs_by_region: dict[str, int]


# ---------- fake data ----------
def now_hour() -> datetime:
    return datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)


def intensity(region_id: str, ts: datetime) -> float:
    """Synthetic carbon intensity: evening demand peak + slow 'weather' swings + noise."""
    r = REGION_BY_ID[region_id]
    hours = ts.timestamp() / 3600
    daily = 0.15 * math.cos((ts.hour - 18) / 24 * 2 * math.pi)        # dirtiest ~18:00
    weather = r["wind"] * math.sin(2 * math.pi * hours / 31 + r["phase"])  # windy spells
    noise = random.Random(f"{region_id}{ts:%Y%m%d%H}").uniform(-0.05, 0.05)
    return round(max(20.0, r["base"] * (1 + daily + weather + noise)), 1)


def forecast(region_id: str, hours: int = HORIZON_HOURS) -> list[ForecastPoint]:
    start = now_hour()
    return [
        ForecastPoint(region=region_id, timestamp=start + timedelta(hours=h),
                      intensity=intensity(region_id, start + timedelta(hours=h)))
        for h in range(hours)
    ]


JOBS: dict[str, Job] = {}
_round_robin = {"next": 0}


def status_of(d: Decision) -> str:
    t = datetime.now(timezone.utc)
    if t < d.start_time:
        return "scheduled"
    return "running" if t < d.end_time else "completed"


def schedule(req: JobCreate) -> Decision:
    """Very simple greedy stand-in for the real PuLP scheduler (Issa's part)."""
    eligible = [r["id"] for r in REGIONS if req.policy == "all" or r["eu"]]
    start = now_hour()
    deadline = req.deadline if req.deadline.tzinfo else req.deadline.replace(tzinfo=timezone.utc)
    latest_start = min(int((deadline - start).total_seconds() // 3600) - req.duration_hours,
                       HORIZON_HOURS - req.duration_hours)
    if latest_start < 0:
        raise HTTPException(422, "Deadline is too soon for this job's duration.")

    power_kw = (req.cpu_cores * WATTS_PER_CPU + req.memory_gb * WATTS_PER_GB) / 1000

    def avg(region: str, offset: int) -> float:
        pts = [intensity(region, start + timedelta(hours=offset + h)) for h in range(req.duration_hours)]
        return sum(pts) / len(pts)

    best_avg, best_region, best_offset = min(
        (avg(r, o), r, o) for r in eligible for o in range(latest_start + 1)
    )
    # Baseline: carbon-unaware round-robin, starting immediately (as in the paper).
    base_region = eligible[_round_robin["next"] % len(eligible)]
    _round_robin["next"] += 1
    base_g = power_kw * req.duration_hours * avg(base_region, 0)
    est_g = power_kw * req.duration_hours * best_avg
    saved = base_g - est_g
    begin = start + timedelta(hours=best_offset)
    return Decision(
        region=best_region, region_name=REGION_BY_ID[best_region]["name"],
        start_time=begin, end_time=begin + timedelta(hours=req.duration_hours),
        avg_intensity=round(best_avg, 1), estimated_emissions_g=round(est_g, 2),
        baseline_region=base_region, baseline_emissions_g=round(base_g, 2),
        co2_saved_g=round(saved, 2),
        saved_percent=round(100 * saved / base_g, 1) if base_g else 0.0,
        eligible_regions=eligible,
    )


def add_job(req: JobCreate) -> Job:
    d = schedule(req)
    job = Job(id=uuid.uuid4().hex[:8], status=status_of(d),
              created_at=datetime.now(timezone.utc), decision=d, **req.model_dump())
    JOBS[job.id] = job
    return job


# A few sample jobs so the dashboard is not empty on first load.
for _name, _cpu, _mem, _dur, _ddl, _pol in [
    ("nightly-etl", 2, 4, 3, 20, "all"),
    ("model-training", 8, 32, 6, 40, "eu_only"),
    ("report-render", 1, 2, 1, 8, "all"),
]:
    add_job(JobCreate(name=_name, cpu_cores=_cpu, memory_gb=_mem, duration_hours=_dur,
                      deadline=now_hour() + timedelta(hours=_ddl), policy=_pol))


# ---------- endpoints ----------
@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/regions", response_model=list[Region])
def list_regions():
    return REGIONS


@app.get("/api/forecasts", response_model=list[ForecastPoint])
def get_forecasts(region: str | None = None, hours: int = HORIZON_HOURS):
    if region and region not in REGION_BY_ID:
        raise HTTPException(404, f"Unknown region '{region}'")
    hours = max(1, min(hours, HORIZON_HOURS))
    ids = [region] if region else list(REGION_BY_ID)
    return [p for r in ids for p in forecast(r, hours)]


@app.post("/api/jobs", response_model=Job, status_code=201)
def create_job(req: JobCreate):
    return add_job(req)


@app.get("/api/jobs", response_model=list[Job])
def list_jobs():
    jobs = sorted(JOBS.values(), key=lambda j: j.created_at, reverse=True)
    return [j.model_copy(update={"status": status_of(j.decision)}) for j in jobs]


@app.get("/api/jobs/{job_id}", response_model=Job)
def get_job(job_id: str):
    job = JOBS.get(job_id)
    if not job:
        raise HTTPException(404, "Job not found")
    return job.model_copy(update={"status": status_of(job.decision)})


@app.get("/api/stats", response_model=Stats)
def stats():
    jobs = list(JOBS.values())
    by_region: dict[str, int] = {}
    for j in jobs:
        by_region[j.decision.region] = by_region.get(j.decision.region, 0) + 1
    est = sum(j.decision.estimated_emissions_g for j in jobs)
    base = sum(j.decision.baseline_emissions_g for j in jobs)
    return Stats(
        total_jobs=len(jobs), total_emissions_g=round(est, 2), total_baseline_g=round(base, 2),
        total_co2_saved_g=round(base - est, 2),
        avg_saved_percent=round(100 * (base - est) / base, 1) if base else 0.0,
        jobs_by_region=by_region,
    )
