const { get, all, run } = require('../config/db');

const schema = `
CREATE TABLE IF NOT EXISTS registration_windows (
  _id INTEGER PRIMARY KEY AUTOINCREMENT,
  semester INTEGER NOT NULL UNIQUE,
  startTime TEXT NOT NULL,
  endTime TEXT NOT NULL,
  isOpen INTEGER NOT NULL DEFAULT 0,
  updatedAt TEXT NOT NULL
);`;

const clean = (w) => w && { ...w, isOpen: !!w.isOpen };

module.exports = {
  schema,
  find: (semester) => clean(get('SELECT * FROM registration_windows WHERE semester = ?', semester)),
  list: () => all('SELECT * FROM registration_windows ORDER BY semester').map(clean),
  // isOpen is the authoritative switch; startTime/endTime are only displayed.
  isOpen: (semester) => !!get('SELECT 1 FROM registration_windows WHERE semester = ? AND isOpen = 1', semester),
  // semester = null changes every window.
  setOpen: (isOpen, semester) =>
    run('UPDATE registration_windows SET isOpen = ?, updatedAt = ? WHERE semester = COALESCE(?, semester)',
      isOpen ? 1 : 0, new Date().toISOString(), semester).changes,
};
