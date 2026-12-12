const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..', '..');
require('dotenv').config({ path: path.join(ROOT, '.env'), quiet: true });

// Cloud servers run on UTC, but "registrations today" means a day in Pakistan.
process.env.TZ = process.env.TIMEZONE || 'Asia/Karachi';

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  jwtSecret = crypto.randomBytes(32).toString('hex');
  console.warn('JWT_SECRET is not set: using a random one until the next restart.');
}

module.exports = {
  ROOT,
  PORT: Number(process.env.PORT) || 5000,
  DB_FILE: path.resolve(ROOT, process.env.DB_FILE || 'storage/university_chaos.db'),
  JWT_SECRET: jwtSecret,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '8h',
  ENFORCE_SLOTS: process.env.ENFORCE_SLOTS === 'true',
  TRUST_PROXY: Number(process.env.TRUST_PROXY) || 0,
  SEED_IF_EMPTY: process.env.SEED_IF_EMPTY === 'true',
  MAX_CREDIT_HOURS: 18,
};
