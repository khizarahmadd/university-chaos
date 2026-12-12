const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const compression = require('compression');
const { ROOT, TRUST_PROXY } = require('./config/env');
const { apiLimiter } = require('./middleware/rateLimits');
const { notFound, errorHandler } = require('./middleware/errorHandler');
require('./models'); // creates the tables

const app = express();
app.disable('x-powered-by');
// On a host the visitor's address arrives in a header set by its proxies. The
// rate limits need that address, otherwise all visitors would share one limit.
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

// After "npm run build" this server also delivers the website, so one address
// is enough for a deployment. During development Vite does this instead.
const WEBSITE = path.join(ROOT, '..', 'frontend', 'dist');
if (fs.existsSync(WEBSITE)) {
  app.use(compression()); // the API answers are too small to need it
  // The names in /assets change with their content, so browsers may keep them.
  app.use('/assets', express.static(path.join(WEBSITE, 'assets'), { immutable: true, maxAge: '1y' }));
  app.use(express.static(WEBSITE));
  // Any other address, such as /fee, is a page of the React app.
  app.get(/^\/(?!api\/|assets\/)/, (req, res) => res.sendFile(path.join(WEBSITE, 'index.html')));
}

app.use(notFound);
app.use(errorHandler);

module.exports = app;
