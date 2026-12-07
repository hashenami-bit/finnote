# Deployment guide (Render + Neon)

Checked against the official docs on 2026-12-07. Free tiers change, so re-check before the demo.

| Part | Service | Plan | Key limits |
|---|---|---|---|
| Web app + API | Render web service | Free | Sleeps after 15 min idle. The first request after that takes about 1 min. 750 instance hours/month. |
| Database | Neon PostgreSQL | Free | 1 GB. Autosuspends after 5 min idle (wakes in about 1 s). No 30-day expiry. |

Rejected: Render free Postgres (deleted 30 days after creation, no backups) and Supabase free (pauses after 7 days of low activity). Paid fallback if needed: Render web $7/month (no sleeping), Render Postgres $6/month.

## Steps (you do these: they need your own accounts)
1. **Neon:** sign up at neon.com and create project `finnote` (region: Frankfurt, close to Render's Frankfurt region). Copy the **connection string** and make sure it ends with `?sslmode=require`.
   - Least privilege (recommended): in the Neon SQL editor, create a separate role for the app that is not the project owner.
2. **Render:** sign up at render.com with GitHub. Choose **New → Blueprint** and select the `finnote` repo. Render reads `render.yaml`.
3. When asked, paste the Neon string into `DATABASE_URL`. `SESSION_SECRET` is generated for you.
4. Deploy. The build runs `npm ci`, builds shared/server/client, applies migrations (`prisma migrate deploy`) and seeds the built-in categories.
5. Check: `https://<your-service>.onrender.com/api/v1/health` → `{"status":"ok","database":"ok",...}`. Then register, log in, and add an account and a transaction.
6. Add the live URL to `README.md` and `PROJECT_STATUS.md`.

## What was actually set up (2026-12-07)
- Live URL: https://finnote-kng5.onrender.com (Render Blueprint `finnote`, free plan, Frankfurt, auto-deploys on every push to `main`).
- Neon project `finnote`: AWS Europe Central 1 (Frankfurt), Postgres 18, free plan. `DATABASE_URL` is the **direct** connection (Connection pooling switched off in the Connect dialog), because Prisma migrations should not run through the pooler.
- Render needs the Render GitHub App installed on **only** the `finnote` repo (the repo is private).
- The connection string with the password lives only in Render's environment settings.

## How production is configured (for report section 3)
- **Build / start:** see `render.yaml` (`npm run build`, then `npm start` → `node server/dist/index.js`).
- **Port binding:** the server listens on `process.env.PORT` (Render sets it) on `0.0.0.0`.
- **TLS and proxy:** Render ends HTTPS at its proxy and forwards plain HTTP to the app. `app.set('trust proxy', 1)` makes Express trust one hop of `X-Forwarded-*`, so `req.protocol` is `https` and secure cookies work.
- **Secrets:** only in Render environment variables. `.env` is git-ignored and `.env.example` documents the names.
- **Database SSL:** `sslmode=require` in `DATABASE_URL`, so traffic to Neon is encrypted.
- **Security config:** Helmet headers (CSP, HSTS, frame blocking, nosniff), CORS allow-list (empty = same origin only), 100 KB JSON limit and 1 MB CSV limit, rate limits (600 requests per 15 min per IP; 10 failed auth attempts per 15 min), `Cache-Control: no-store` on API responses.
- **Node version:** `NODE_VERSION=24` (LTS, Render's default line). Developed on Node 26. Both satisfy `engines.node >=22.18`.

## Before the live demo
- Open the site about 2 minutes early so the free service wakes up.
- Optional: a free uptime pinger hitting `/api/v1/health` every 10 min keeps it awake. It uses about 744 h/month, so it just fits inside 750 h.

## Self-hosted comparison (Nginx), notes for report section 3
On your own VPS you would have to do yourself what Render does for you:
1. Install Node and run the app under a process manager (`pm2` or a `systemd` service) so it restarts on crash and on reboot.
2. Put **Nginx** in front as a reverse proxy: `proxy_pass http://127.0.0.1:3000;` and set `X-Forwarded-Proto` / `X-Forwarded-For`.
3. Get TLS certificates from Let's Encrypt (`certbot --nginx`) and set up auto-renewal.
4. Firewall (`ufw`): allow only 22, 80 and 443. Don't expose 3000 or 5432.
5. Install, secure, back up and patch PostgreSQL yourself.
6. Optionally serve the static `client/dist` straight from Nginx with gzip and cache headers.

Trade-off: a VPS gives full control and no cold starts, but more ops work and security risk. Render/Neon give managed TLS, deploys and DB with little setup, but there are cold starts and vendor limits.
