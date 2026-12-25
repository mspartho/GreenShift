// Small display helpers shared by the components.
export const REGION_COLORS = {
  'europe-north1': '#2E7D32',
  'europe-west1': '#1565C0',
  'europe-west2': '#6A1B9A',
  'europe-west4': '#EF6C00',
  'us-central1': '#C62828',
}

export function grams(g) {
  if (g >= 1000) return `${(g / 1000).toFixed(2)} kg`
  return `${g.toFixed(g < 10 ? 2 : 1)} g`
}

export function shortTime(iso) {
  return new Date(iso).toLocaleString([], {
    weekday: 'short', hour: '2-digit', minute: '2-digit',
  })
}

export function hourLabel(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

// Value for <input type="datetime-local"> that is `hours` from now, in local time.
export function localInputValue(hours) {
  const d = new Date(Date.now() + hours * 3600 * 1000)
  d.setMinutes(0, 0, 0)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`
}
