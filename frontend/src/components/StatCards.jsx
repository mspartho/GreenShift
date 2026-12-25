import { grams } from '../format.js'

// The four headline numbers at the top of the dashboard.
export default function StatCards({ stats }) {
  const cards = stats
    ? [
        { label: 'Jobs scheduled', value: stats.total_jobs },
        { label: 'CO₂ saved', value: grams(stats.total_co2_saved_g), accent: true },
        { label: 'Average saving', value: `${stats.avg_saved_percent}%`, accent: true },
        { label: 'Emitted vs. round-robin', value: `${grams(stats.total_emissions_g)} / ${grams(stats.total_baseline_g)}` },
      ]
    : []

  return (
    <section className="stats" aria-label="Summary">
      {stats
        ? cards.map((c) => (
            <div key={c.label} className={`card stat ${c.accent ? 'accent' : ''}`}>
              <span className="stat-label">{c.label}</span>
              <span className="stat-value">{c.value}</span>
            </div>
          ))
        : [1, 2, 3, 4].map((i) => <div key={i} className="card stat skeleton" />)}
    </section>
  )
}
