// SQLite through Node's built-in driver: no database server to install.
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { DB_FILE } = require('./env');

fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
const db = new DatabaseSync(DB_FILE);

// WAL lets readers work while one writer writes; busy_timeout makes a second
// writer wait for its turn instead of failing.
db.exec('PRAGMA busy_timeout = 5000');
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA synchronous = NORMAL');
db.exec('PRAGMA foreign_keys = ON');

// Prepared statements are cached. Values are always bound with "?", never
// concatenated into the SQL, so SQL injection is not possible.
const cache = new Map();
function prepare(sql) {
  if (!cache.has(sql)) cache.set(sql, db.prepare(sql));
  return cache.get(sql);
}

const get = (sql, ...params) => prepare(sql).get(...params);
const all = (sql, ...params) => prepare(sql).all(...params);
const run = (sql, ...params) => prepare(sql).run(...params);

// Runs fn inside one transaction: everything is saved, or nothing is.
// BEGIN IMMEDIATE takes the write lock first, so two requests (even from two
// server processes) can never interleave inside this block.
// fn must be synchronous.
function transaction(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

module.exports = { db, get, all, run, transaction };
