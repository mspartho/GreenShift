# GreenShift dashboard: front-end design decisions

Author: Md Abdullah All Mamun Partho (Member B)

The dashboard lets a user submit a job, see where and when GreenShift will run it, and compare its emissions with a carbon-unaware scheduler. This note explains the design choices and the alternatives we compared.

## 1. Technology choices

### Framework: React + Vite

| Option | Strengths | Why not chosen / why chosen |
|---|---|---|
| **React + Vite (chosen)** | Interactive single-page app; builds to plain static files; large chart ecosystem; fast dev server | Built files are served by Nginx, so the front-end needs no server runtime and runs in a small container (25m CPU, 32 Mi memory requested). The UI and API deploy and scale independently. React is also the framework the team already knew. |
| Streamlit | Very quick for Python data apps | Needs a Python server process and a WebSocket per user session; heavier container; limited control over layout and accessibility; ties the UI to the backend's language and release cycle |
| Server-rendered pages (Flask + Jinja) | Simple; no build step | Full page reload on every action; UI code would live inside the API service, so they could not be deployed or scaled separately |
| Angular | Complete framework | Heavier and steeper learning curve for a small dashboard |

Vite was chosen over Create React App, which the React team deprecated for new apps in February 2025, naming Vite as one of the recommended build tools [3], [4].

### Charts: Recharts
Recharts provides declarative React components that render SVG and resize with the page. Chart.js draws on a canvas, needs a wrapper and is less natural in React. D3 is the most flexible, but it would need much more code for two standard charts.

### Serving: Nginx (non-root) + same-origin API
- The built app is served by `nginx-unprivileged`, which runs as a non-root user, following Kubernetes security practice.
- Nginx also forwards `/api/...` to the API Service. The browser talks to a single address, so there is **no CORS setup** and **only one load balancer** (one forwarding rule) in front of the whole system.
- `/healthz` gives Kubernetes and the Google load balancer a cheap health check.
- Hashed JS and CSS files are cached by browsers for a year (`Cache-Control: immutable`).
- **gzip compression** shrinks the JavaScript bundle from **678,592 bytes to 194,666 bytes (−71%)**, measured locally with `curl`. API responses are compressed too, which means faster loading and less network egress.

## 2. Usability: Nielsen's 10 heuristics [1]

| Heuristic | How the dashboard applies it |
|---|---|
| 1. Visibility of system status | "API online / offline" indicator; button changes to "Scheduling…"; success message after submitting; data refreshes every 30 s; placeholder cards while loading |
| 2. Match with the real world | Plain labels ("Finish by", "Where may it run?"); region names (Finland, London) instead of IDs (europe-north1); real units (g CO₂, gCO₂/kWh) |
| 3. User control and freedom | Form can be edited before submitting; "EU regions only" chart filter can be switched on and off. *Limitation: a scheduled job cannot be cancelled yet.* |
| 4. Consistency and standards | Each region has the same colour in the chart and the table; every section uses the same card layout; standard HTML form controls |
| 5. Error prevention | Inputs have limits (CPU 0.25–16, memory 0.5–64 GB, duration 1–24 h); the deadline defaults to 12 h ahead; the policy is a choice between two valid options |
| 6. Recognition rather than recall | Every field is labelled; each section has a one-line hint; the table shows the baseline region next to the chosen one |
| 7. Flexibility and efficiency | Sensible defaults, so a job can be submitted by typing only a name; fully usable with the keyboard |
| 8. Aesthetic and minimalist design | Four headline numbers, two charts and one table; neutral colours, with green used only for savings |
| 9. Recognise, diagnose and recover from errors | API validation errors are shown in plain words (e.g. "Deadline is too soon for this job's duration."); a banner explains when the API cannot be reached |
| 10. Help and documentation | Hints under each heading; the footer explains how emissions are estimated; live API docs at `/docs` |

## 3. Accessibility: WCAG 2.2 [2]

- **Labels (1.3.1, 3.3.2):** every input sits inside a `<label>`; the radio buttons use `<fieldset>`/`<legend>`; table headers use `scope="col"`.
- **Status messages (4.1.3):** success uses `role="status"` and errors use `role="alert"`, so screen readers announce them.
- **Not colour alone (1.4.1):** status badges contain words (Scheduled / Running / Completed); chart lines have a named legend; the region colour square sits next to the region name.
- **Focus visible (2.4.7):** inputs show a clear green outline when focused.
- **Contrast (1.4.3):** every text/background pair meets AA (4.5:1), calculated with the WCAG formula, e.g. muted text 5.32:1, green accent 5.13:1, error text 5.72:1, button text 5.13:1.
- **Responsive:** below 900 px wide, the layout changes from two columns to one.

## 4. Known limitations and next steps
- A job cannot be cancelled or edited after submission.
- There is no sign-in. It isn't needed for the demo, but a real multi-user service would need it.
- The site uses HTTP only; HTTPS with a Google-managed certificate needs a domain name.
- The chart library makes up most of the bundle; it could be loaded only when needed (code-splitting).

## References
[1] J. Nielsen, "10 Usability Heuristics for User Interface Design," Nielsen Norman Group. [Online]. Available: https://www.nngroup.com/articles/ten-usability-heuristics/
[2] W3C, "Web Content Accessibility Guidelines (WCAG) 2.2," W3C Recommendation, 2023. [Online]. Available: https://www.w3.org/TR/WCAG22/
[3] M. Carroll and R. Hanlon, "Sunsetting Create React App," React Blog, Feb. 14, 2025. [Online]. Available: https://react.dev/blog/2025/02/14/sunsetting-create-react-app
[4] Vite, "Getting Started." [Online]. Available: https://vite.dev/guide/
