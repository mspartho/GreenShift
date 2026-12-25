import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// In development, calls to /api are forwarded to the API on port 8000
// (the mock API now, Issa's real API later). In Kubernetes, the Ingress does this job.
export default defineConfig({
  plugins: [react()],
  build: { chunkSizeWarningLimit: 800 }, // the chart library is large; fine for this app
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:8000' },
  },
})
