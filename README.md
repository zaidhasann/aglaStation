# aglaStation (NextStation)

Delhi Metro synchronized listening and anonymous commuter chat PWA.

## Architecture
- `shared/` (`agla-station-shared`): TypeScript types and Socket.io event constants.
- `server/` (`agla-station-server`): Express + Socket.io real-time sync server (Render).
- `client/` (`client`): Next.js 14 App Router PWA (Vercel).

## Local Development
Build `shared` first:
```bash
cd shared && npm install && npm run build
```
Start `server`:
```bash
cd server && npm install && cp .env.example .env && npm run dev
```
Start `client`:
```bash
cd client && npm install && cp .env.example .env.local && npm run dev
```

## Testing
```bash
cd server && npm test
```

## Deployment
### Render (Server — single instance)
- **Build Command:** `cd shared && npm install && npm run build && cd ../server && npm install && npm run build`
- **Start Command:** `cd server && npm start`
- **Required Env:**
  - `NODE_ENV=production`
  - `CORS_ORIGIN=https://your-vercel-app.vercel.app`
  - `TRUSTED_PROXY_HOPS=1`
  - `ADMIN_TOKEN=<strong-random-token>` (optional; unset disables `/admin/*` routes)
  - `REPORTS_FILE_PATH=/var/data/reports.json` (attach a Render Persistent Disk at `/var/data` to retain reports/analytics across deploys)
  - `ANALYTICS_FILE_PATH=/var/data/analytics.json`

### Vercel (Client)
- **Root Directory:** `client`
- **Required Env:**
  - `NEXT_PUBLIC_SERVER_URL=https://your-render-service.onrender.com`

## Rollback
- **Render:** Use the Render Dashboard -> Deploys -> select the previous healthy deploy -> "Rollback to this deploy".
- **Vercel:** Use the Vercel Dashboard -> Deployments -> select the previous production deployment -> "Promote to Production".
