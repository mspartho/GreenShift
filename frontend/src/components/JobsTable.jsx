import { REGION_COLORS, grams, shortTime } from '../format.js'

// All jobs with their scheduling decision.
export default function JobsTable({ jobs, regions }) {
  const nameOf = (id) => regions.find((r) => r.id === id)?.name ?? id

  return (
    <section className="card" aria-labelledby="jobs-title">
      <h2 id="jobs-title">Jobs</h2>
      {jobs.length === 0 ? (
        <p className="hint">No jobs yet. Submit one above.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Job</th><th scope="col">Status</th><th scope="col">Region</th>
                <th scope="col">Starts</th><th scope="col">Duration</th><th scope="col">Policy</th>
                <th scope="col" className="num">CO₂</th><th scope="col" className="num">Saved</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={j.id}>
                  <td><strong>{j.name}</strong><div className="muted">{j.cpu_cores} CPU · {j.memory_gb} GB</div></td>
                  <td><span className={`badge ${j.status}`}>{j.status}</span></td>
                  <td>
                    <span className="swatch" style={{ background: REGION_COLORS[j.decision.region] }} aria-hidden="true" />
                    {j.decision.region_name}
                    <div className="muted">baseline: {nameOf(j.decision.baseline_region)}</div>
                  </td>
                  <td>{shortTime(j.decision.start_time)}</td>
                  <td>{j.duration_hours} h</td>
                  <td>{j.policy === 'eu_only' ? 'EU only' : 'Any'}</td>
                  <td className="num">{grams(j.decision.estimated_emissions_g)}</td>
                  <td className="num saved">{j.decision.saved_percent}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
