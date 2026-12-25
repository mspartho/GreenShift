import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

// Emissions per job: GreenShift's choice vs. the round-robin baseline.
export default function SavingsChart({ jobs }) {
  const rows = jobs.slice(0, 10).reverse().map((j) => ({
    name: j.name,
    GreenShift: j.decision.estimated_emissions_g,
    'Round-robin': j.decision.baseline_emissions_g,
  }))

  return (
    <section className="card" aria-labelledby="savings-title">
      <h2 id="savings-title">Emissions per job: GreenShift vs. round-robin</h2>
      <p className="hint">Estimated grams of CO₂ for the latest jobs.</p>
      <div className="chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e3e8e4" />
            <XAxis dataKey="name" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} />
            <Tooltip formatter={(v) => `${v} g`} />
            <Legend />
            <Bar dataKey="Round-robin" fill="#B0BEC5" radius={[4, 4, 0, 0]} />
            <Bar dataKey="GreenShift" fill="#2E7D32" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}
