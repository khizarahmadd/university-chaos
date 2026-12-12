# One container serves both the API and the built React site, so the browser's
# relative /api calls work on a single URL with no CORS and no second service.

# ---------- 1. build the React app ----------
FROM node:24-bookworm-slim AS frontend
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# ---------- 2. runtime ----------
FROM node:24-bookworm-slim
ENV NODE_ENV=production \
    PORT=5000 \
    DB_FILE=storage/university_chaos.db

# glibc image (not Alpine): bcrypt's prebuilt binary and node:sqlite both need it.
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY backend/ ./
COPY --from=frontend /app/frontend/dist /app/frontend/dist
RUN mkdir -p /app/backend/storage

EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=3s --start-period=25s \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||5000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Seed only when there is no database yet: on a host with a persistent disk this
# keeps the data across restarts, on an ephemeral host every boot starts fresh.
# --quick: a free host has very little CPU, and 200 password hashes would take minutes.
CMD ["sh", "-c", "if [ ! -f \"$DB_FILE\" ]; then node --disable-warning=ExperimentalWarning scripts/seed.js --quick; fi; exec node --disable-warning=ExperimentalWarning src/server.js"]
