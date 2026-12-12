const express = require('express');
const cors = require('cors');
const { apiLimiter } = require('./middleware/rateLimits');
const { notFound, errorHandler } = require('./middleware/errorHandler');
require('./models'); // creates the tables

const app = express();
app.disable('x-powered-by');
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

app.use(notFound);
app.use(errorHandler);

module.exports = app;
