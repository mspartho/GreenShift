// All calls to the GreenShift API go through here (see docs/api-contract.md).
const BASE = '/api'

async function request(path, options = {}) {
  const res = await fetch(BASE + path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!res.ok) {
    let message = `${res.status} ${res.statusText}`
    try {
      const body = await res.json()
      if (typeof body.detail === 'string') message = body.detail
      else if (Array.isArray(body.detail)) {
        message = body.detail.map((d) => `${d.loc.at(-1)}: ${d.msg}`).join('; ')
      }
    } catch {
      // response was not JSON; keep the status text
    }
    throw new Error(message)
  }
  return res.json()
}

export const api = {
  health: () => request('/health'),
  regions: () => request('/regions'),
  forecasts: (hours = 48) => request(`/forecasts?hours=${hours}`),
  jobs: () => request('/jobs'),
  stats: () => request('/stats'),
  createJob: (job) => request('/jobs', { method: 'POST', body: JSON.stringify(job) }),
}
