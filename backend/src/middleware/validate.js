const AppError = require('../utils/AppError');

const fail = (message) => { throw new AppError(400, message); };

// Small checkers: each returns the clean value or throws a 400 error.
const text = (value, name, max = 200) => {
  if (typeof value !== 'string' || !value.trim()) fail(`${name} is required`);
  if (value.trim().length > max) fail(`${name} is too long (maximum ${max} characters)`);
  return value.trim();
};
const integer = (value, name, min, max) => {
  if (!Number.isInteger(value) || value < min || value > max) fail(`${name} must be a whole number from ${min} to ${max}`);
  return value;
};
const number = (value, name, min, max) => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    fail(`${name} must be a number from ${min} to ${max}`);
  }
  return value;
};
const bool = (value, name) => {
  if (typeof value !== 'boolean') fail(`${name} must be true or false`);
  return value;
};
const date = (value, name) => {
  const d = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : null;
  if (!d || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) fail(`${name} must be a date like 2027-05-10`);
  return value;
};
const time = (value, name) => {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) fail(`${name} must be a time like 09:00`);
  return value;
};
const dateTime = (value, name) => {
  const ms = typeof value === 'string' ? Date.parse(value) : NaN;
  if (Number.isNaN(ms)) fail(`${name} must be a date and time like 2027-01-05T09:00:00+05:00`);
  return new Date(ms).toISOString();
};
// Ids arrive as text in the URL and as number (or text) in the body.
const id = (value, name = 'id') => {
  const n = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (!Number.isSafeInteger(n) || n < 1) fail(`${name} is not a valid id`);
  return n;
};

module.exports = { fail, text, integer, number, bool, date, time, dateTime, id };
