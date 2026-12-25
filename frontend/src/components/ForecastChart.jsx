import { useMemo, useState } from 'react'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { REGION_COLORS, hourLabel } from '../format.js'

// 48-hour carbon-intensity forecast, one line per region.
export default function ForecastChart({ regions, forecasts }) {
  const [euOnly, setEuOnly] = useState(false)
  const shown = regions.filter((r) => !euOnly || r.eu)

  // Turn [{region, timestamp, intensity}] into rows: {time, europe-north1: 120, ...}
  const rows = useMemo(() => {
    const byTime = new Map()
    for (const p of forecasts) {
      if (!byTime.has(p.timestamp)) byTime.set(p.timestamp, { time: hourLabel(p.timestamp) })
      byTime.get(p.timestamp)[p.region] = p.intensity
    }
    return [...byTime.values()]
  }, [forecasts])

  return (
    <section className="card" aria-labelledby="forecast-title">
      <div className="card-head">
        <h2 id="forecast-title">Carbon-intensity forecast (next 48 h)</h2>
        <label className="toggle"><input type="checkbox" checked={euOnly} onChange={(e) => setEuOnly(e.target.checked)} /> EU regions only</label>
      </div>
      <p className="hint">Lower is cleaner (gCO₂ per kWh). GreenShift aims jobs at the dips.</p>
      <div className="chart">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e3e8e4" />
            <XAxis dataKey="time" interval={5} tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} unit="" />
            <Tooltip formatter={(v, name) => [`${v} g/kWh`, regions.find((r) => r.id === name)?.name ?? name]} />
            <Legend formatter={(id) => regions.find((r) => r.id === id)?.name ?? id} />
            {shown.map((r) => (
              <Line key={r.id} type="monotone" dataKey={r.id} stroke={REGION_COLORS[r.id]} dot={false} strokeWidth={2} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}
