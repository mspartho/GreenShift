import { useCallback, useEffect, useState } from 'react'
import { api } from './api.js'
import StatCards from './components/StatCards.jsx'
import JobForm from './components/JobForm.jsx'
import ForecastChart from './components/ForecastChart.jsx'
import SavingsChart from './components/SavingsChart.jsx'
import JobsTable from './components/JobsTable.jsx'

const REFRESH_MS = 30000 // refresh data every 30 seconds

export default function App() {
  const [regions, setRegions] = useState([])
  const [forecasts, setForecasts] = useState([])
  const [jobs, setJobs] = useState([])
  const [stats, setStats] = useState(null)
  const [online, setOnline] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const [r, f, j, s] = await Promise.all([
        api.regions(), api.forecasts(), api.jobs(), api.stats(),
      ])
      setRegions(r); setForecasts(f); setJobs(j); setStats(s)
      setOnline(true); setError('')
    } catch (e) {
      setOnline(false)
      setError(`Could not reach the GreenShift API (${e.message}).`)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data fetch
    load()
    const timer = setInterval(load, REFRESH_MS)
    return () => clearInterval(timer)
  }, [load])

  return (
    <div className="page">
      <header className="header">
        <div className="brand">
          <img src="/leaf.svg" alt="" width="36" height="36" />
          <div>
            <h1>GreenShift</h1>
            <p>Carbon-aware workload scheduler on Google Kubernetes Engine · deployed by GitHub Actions</p>
          </div>
        </div>
        <span className={`status ${online ? 'ok' : online === false ? 'down' : ''}`}>
          <span className="dot" aria-hidden="true" />
          {online ? 'API online' : online === false ? 'API offline' : 'Connecting…'}
        </span>
      </header>

      {error && <div className="banner error" role="alert">{error}</div>}

      <StatCards stats={stats} />

      <div className="grid">
        <JobForm onCreated={load} />
        <ForecastChart regions={regions} forecasts={forecasts} />
      </div>

      <SavingsChart jobs={jobs} />
      <JobsTable jobs={jobs} regions={regions} />

      <footer className="footer">
        Emissions are estimates (power × forecast carbon intensity), compared with a
        carbon-unaware round-robin scheduler. INM429 Cloud Computing, group PG-6.
      </footer>
    </div>
  )
}
