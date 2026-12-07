# Deployment & Database Backup Runbook

## 1. Production Environment Variables (`server/.env`)
- Set `NODE_ENV=production`
- Set `PORT` and `CLIENT_URL` to your deployed domain (HTTPS origin)
- Set strong 64-character cryptographic secrets for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`
- Set `MONGO_URI` with least-privilege MongoDB Atlas user and restricted Network Access IP allowlist
- Optional: Set `PUPPETEER_EXECUTABLE_PATH` if running inside a slim container with preinstalled Chromium

## 2. Initial Production Bootstrap
1. `npm --prefix server ci --omit=dev`
2. `npm --prefix server run seed` (creates initial Administrator and default `CompanySettings`)
3. Change default Admin password immediately via `PATCH /api/v1/auth/change-password`
4. Start server under a process manager or load-balanced cluster (e.g., `pm2 start src/server.js -i max --name quotation-api`). Distributed cron locks (`JobLock` in MongoDB) prevent duplicate cron runs across nodes.

## 3. Load Balancer Health & Readiness Probes
- **Liveness probe:** `GET /api/v1/health/live` (process uptime/PID only, no DB query)
- **Readiness probe:** `GET /api/v1/health/ready` (`200` when MongoDB ping succeeds, `503` when disconnected)
- **Full diagnostics:** `GET /api/v1/health` and `GET /api/v1/health/db-test` (includes database & in-memory cache statistics)

## 3. Automated Database Backup & Verification
Backups export every collection in BSON-faithful compressed Extended JSON (`*.ejson.gz`) into `server/backups/backup-YYYYMMDD-HHMMSS/` alongside `manifest.json` (no external `mongodump` binary required):
- **Create a backup:** `npm --prefix server run backup`
- **Dry-run verify latest backup:** `npm --prefix server run restore`
- **Verify a specific backup folder:** `node server/src/scripts/restoreDb.js --dir=./backups/backup-YYYYMMDD-HHMMSS`
- **Restore (overwrites existing collections — use carefully):** `node server/src/scripts/restoreDb.js --apply --dir=./backups/backup-YYYYMMDD-HHMMSS`

Schedule `npm --prefix server run backup` daily via OS Task Scheduler / cron and copy `server/backups/` + `server/uploads/` to off-server durable storage.

