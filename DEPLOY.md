# Deploying University Chaos

The app is **one server**: Express serves `/api/*` and also the built React site. That is a
deliberate choice, and it is what makes deployment simple — the browser calls `/api` relative
to the page it is on, so there is no CORS, no second domain, and no `VITE_API_URL` to keep in
sync.

```
https://your-app.example.com      ->  Express
  /api/*                          ->  JSON API
  /assets/*                       ->  hashed Vite bundle (cached 1 year)
  everything else                 ->  index.html (React Router)
  storage/university_chaos.db     ->  SQLite file on disk
```

## What the server needs

| Requirement | Value | Why |
|---|---|---|
| Node.js | 24 (>= 22.13) | uses the built-in `node:sqlite` module |
| Disk | ~1 MB for the DB, writable | SQLite file + WAL |
| Env `JWT_SECRET` | long random string | without it a new secret is generated each boot and every session is logged out |
| Env `PORT` | set by the host | the server reads it |
| Env `DB_FILE` | `storage/university_chaos.db` | relative to `backend/` |
| Env `SEED_IF_EMPTY` | `true` (already set in the Dockerfile) | fills an empty database with the demo data at the start |
| Env `TRUST_PROXY` | `1` (default) | number of proxies in front, so the rate limits see each visitor's own IP |
| Env `TIMEZONE` | `Asia/Karachi` (default) | cloud servers run on UTC; "registrations today" needs the local day |

**The single most important deployment decision:** SQLite is a file. On a host with an
**ephemeral** filesystem (Render free, Koyeb free, Vercel, Netlify Functions) the database is
recreated on every deploy and every restart. The container seeds itself automatically when no
database exists, so the site is always usable — but registrations a visitor made are lost on
redeploy. If you need the data to survive, pick a host with a **persistent volume** (Railway,
Fly, a VPS) and mount it at `/app/backend/storage`.

---

## Option A — Render, free, no credit card (fastest)

1. Push this repo to GitHub (already done: `khizarahmadd/university-chaos`).
2. Render dashboard → **New → Blueprint** → select the repo. It reads `render.yaml`.
3. Confirm. `JWT_SECRET` is generated for you; the Docker image builds both frontend and backend.
4. Wait ~3–5 minutes for the first build. You get `https://university-chaos.onrender.com`.

**Two things to know about the free plan:**

- The service **sleeps after 15 minutes of inactivity** and takes 30–60 seconds to wake.
  Open the URL yourself a minute before judges look at it.
- No persistent disk, so a deploy resets the demo data (it reseeds automatically).

Every other Render plan can attach a disk at `/app/backend/storage` to fix the data loss.

The open quiz (CSC361) is available for 4 hours after the database was created. On the free plan
a restart (**Manual Deploy → Restart service**) creates it again, so do that shortly before judging.
With a persistent volume, delete the database file or run `npm run seed` in the container instead.

## Option B — Railway, with a persistent volume (recommended if you can spare the trial credit)

1. Railway → **New Project → Deploy from GitHub repo**. It detects `Dockerfile` and `railway.json`.
2. **Variables:** add `JWT_SECRET` (a long random string) and `NODE_ENV=production`.
3. **Settings → Volumes → Add Volume**, mount path **`/app/backend/storage`**.
4. **Settings → Networking → Generate Domain.**

Because the volume is mounted, the container sees an existing database after the first boot and
runs `npm run seed` only once. Deploys keep everyone's data.

## A host without Docker

The `package.json` in the main folder builds and starts everything with two commands:

- Build command: `npm run build`
- Start command: `npm start`
- Node version 24, and the variables `JWT_SECRET` and `SEED_IF_EMPTY=true`

## Option C — Any VPS with Docker (DigitalOcean, Vultr, Oracle free tier)

```bash
ssh root@your-server
apt update && apt install -y docker.io
git clone https://github.com/khizarahmadd/university-chaos.git
cd university-chaos
docker build -t university-chaos .
mkdir -p /srv/uc
docker run -d --name uc --restart unless-stopped \
  -p 127.0.0.1:5000:5000 \
  -v /srv/uc:/app/backend/storage \
  -e JWT_SECRET="$(openssl rand -hex 32)" \
  -e NODE_ENV=production \
  university-chaos
```

Then put HTTPS in front of it — Caddy is two lines:

```bash
apt install -y caddy
caddy reverse-proxy --from your.domain.com --to 127.0.0.1:5000
```

## Option D — No hosting at all (onsite demo)

If the judges watch you demo on your own machine, cloud hosting adds risk for no benefit. Run
locally and let a tunnel give you a public link if you need one:

```bash
# in the main folder; stop other running copies of the project first
npm run build
npm start                                            # http://localhost:5000 (PORT in backend/.env)
# optional, in a second terminal: a public link
npx cloudflared tunnel --url http://localhost:5000   # or: npx localtunnel --port 5000
```

With an empty database run `npm run seed` in `backend/` once, or set `SEED_IF_EMPTY=true`.

The tunnel URL dies when the laptop sleeps or the terminal closes. For a judged event, a real
host is safer; for a live walkthrough on your own machine, this is fine.

---

## After deploying — verify in this order

```bash
BASE=https://your-app.example.com

curl -s $BASE/api/health                 # {"success":true,...}
curl -s -o /dev/null -w "%{http_code}\n" $BASE/          # 200 (the React app)
curl -s -o /dev/null -w "%{http_code}\n" $BASE/admin/courses  # 200, still the app (SPA fallback)
```

1. Open the site, log in as `FA24-BCS-001` / `Student@123`.
2. Admin (`ADMIN-001` / `Admin@123`) → dashboard shows real numbers, not zeroes.
3. Verify a challan: `CH-2027S-00040` with code `T3VPD4EV` → genuine.
4. Prove no overbooking **against the deployed URL**:

   ```bash
   cd backend
   API_URL=https://your-app.example.com npm run loadtest
   ```

   It must print `Registered : 5 (expected exactly 5)` and `PASS`. This runs the real network
   path, not localhost — it is the strongest single check that the deployment is correct.
5. Refresh on `/admin/challans` — if you get a 404 instead of the page, the static fallback
   broke (check that `frontend/dist` exists in the image).

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Site loads, every API call fails 429 | all visitors share the proxy's IP, because the host has more than one proxy | set `TRUST_PROXY=2` (or 3) in the host's environment variables |
| `Cannot find module 'node:sqlite'` | Node < 22.13 | use the Dockerfile, or set Node 24 on the host |
| `bcrypt` install/build error | Alpine base image, musl | stay on `node:24-bookworm-slim` (glibc) |
| Everyone is logged out after a restart | `JWT_SECRET` unset | set it in the host's environment variables |
| Login works, then "record already exists" on register | database already full from an earlier demo | run `npm run seed`, or redeploy on an ephemeral host |
| First request takes ~50 s | free tier asleep | expected; warm it before judging |
| Data disappears after deploy | ephemeral filesystem | attach a volume at `/app/backend/storage` |

## What I did **not** do

- **No real payment gateway** — the brief forbids it; payment is simulated.
- **No CDN in front of the API.** Static assets get long cache headers; that is enough.
- **No horizontal scaling.** SQLite allows one writer and the rate-limit/cache state lives in
  memory, so this is a single-instance deployment by design. The README says so under
  Limitations — judges respect a known boundary more than a fake one.
