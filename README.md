# Code with Kapil — website and admin panel

Next.js 16 / React 19 frontend. It needs the .NET API in `../backend` running (default http://localhost:5080, or set `API_URL`).

```powershell
npm install
npm run dev
```

- `src/app/(site)` — public pages (server components that call the API)
- `src/app/admin` — admin panel (client components, generated from `/api/admin/schema`)
- `src/components`, `src/lib` — shared UI, API helpers and types

See the main [README](../README.md) for the full setup.
