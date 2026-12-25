import { useState } from 'react'
import { api } from '../api.js'
import { grams, localInputValue, shortTime } from '../format.js'

const EMPTY = {
  name: '', cpu_cores: 2, memory_gb: 4, duration_hours: 2,
  deadline: localInputValue(12), policy: 'all',
}

// Form to submit a job. Shows the scheduler's decision after submitting.
export default function JobForm({ onCreated }) {
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setError(''); setResult(null)
    try {
      const job = await api.createJob({
        name: form.name.trim(),
        cpu_cores: Number(form.cpu_cores),
        memory_gb: Number(form.memory_gb),
        duration_hours: Number(form.duration_hours),
        deadline: new Date(form.deadline).toISOString(),
        policy: form.policy,
      })
      setResult(job)
      setForm({ ...EMPTY, deadline: localInputValue(12) })
      onCreated()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card" aria-labelledby="form-title">
      <h2 id="form-title">Submit a job</h2>
      <p className="hint">GreenShift picks the region and start time with the lowest forecast carbon intensity before your deadline.</p>
      <form onSubmit={submit} className="form">
        <label className="full">Job name
          <input value={form.name} onChange={set('name')} required maxLength={60} placeholder="e.g. nightly-etl" />
        </label>
        <label>CPU cores
          <input type="number" min="0.25" max="16" step="0.25" value={form.cpu_cores} onChange={set('cpu_cores')} required />
        </label>
        <label>Memory (GB)
          <input type="number" min="0.5" max="64" step="0.5" value={form.memory_gb} onChange={set('memory_gb')} required />
        </label>
        <label>Duration (hours)
          <input type="number" min="1" max="24" step="1" value={form.duration_hours} onChange={set('duration_hours')} required />
        </label>
        <label>Finish by
          <input type="datetime-local" value={form.deadline} onChange={set('deadline')} required />
        </label>
        <fieldset className="full">
          <legend>Where may it run?</legend>
          <label className="radio"><input type="radio" name="policy" value="all" checked={form.policy === 'all'} onChange={set('policy')} /> Any region</label>
          <label className="radio"><input type="radio" name="policy" value="eu_only" checked={form.policy === 'eu_only'} onChange={set('policy')} /> EU only (GDPR)</label>
        </fieldset>
        <button type="submit" className="full" disabled={busy}>{busy ? 'Scheduling…' : 'Schedule job'}</button>
      </form>

      {error && <div className="banner error" role="alert">{error}</div>}
      {result && (
        <div className="banner success" role="status">
          <strong>{result.name}</strong> will run in <strong>{result.decision.region_name}</strong> from{' '}
          <strong>{shortTime(result.decision.start_time)}</strong>, emitting about{' '}
          {grams(result.decision.estimated_emissions_g)}: <strong>{result.decision.saved_percent}% less</strong>{' '}
          than round-robin ({grams(result.decision.co2_saved_g)} saved).
        </div>
      )}
    </section>
  )
}
