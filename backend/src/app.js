const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const compression = require('compression');
const { TRUST_PROXY } = require('./config/env');
const { apiLimiter } = require('./middleware/rateLimits');
const { notFound, errorHandler } = require('./middleware/errorHandler');
require('./models'); // creates the tables

const app = express();
app.disable('x-powered-by');
// In production one reverse proxy (Render, Railway, Fly, nginx) sits in front, so
// the real client IP is in X-Forwarded-For. Without this, every visitor shares the
// proxy's IP and the rate limits would apply to all of them together.
app.set('trust proxy', TRUST_PROXY);
app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin' });
  next();
});
app.use(cors({ origin: ['http://localhost:5173', 'http://localhost:3000'] })); // frontend dev servers
app.use('/api', apiLimiter);
app.use(express.json({ limit: '200kb' }));
app.use((req, res, next) => {
  // A missing or non-object body becomes {}, so controllers can always read req.body.x
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) req.body = {};
  next();
});

app.get('/api/health', (req, res) => res.json({ success: true, data: { time: new Date().toISOString() }, message: 'API running' }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/fees', require('./routes/fees'));
app.use('/api/courses', require('./routes/courses'));
app.use('/api/registrations', require('./routes/registrations'));
app.use('/api/exams', require('./routes/exams'));
app.use('/api/results', require('./routes/results'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/admin', require('./routes/admin'));

// In production the built frontend is served from this same server, so the
// browser's relative /api calls work with no CORS and no second domain.
// In development frontend/dist does not exist and Vite proxies /api instead.
const DIST = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (fs.existsSync(path.join(DIST, 'index.html'))) {
  app.use(compression()); // only the website files; the API answers are too small to need it
  // Hashed asset names never change content, so they can be cached for a long time.
  app.use('/assets', express.static(path.join(DIST, 'assets'), { immutable: true, maxAge: '1y' }));
  app.use(express.static(DIST, { index: false, maxAge: '1h' }));
  // Anything else that is not an API call is a client-side route (React Router):
  // return index.html so /admin/courses and a refresh inside the app both work.
  app.use((req, res, next) => {
    if (req.method !== 'GET' || /^\/(api|assets)\//.test(req.path)) return next();
    res.sendFile(path.join(DIST, 'index.html'));
  });
}

app.use(notFound);
app.use(errorHandler);

module.exports = app;
