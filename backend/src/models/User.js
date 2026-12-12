const { get, all, run } = require('../config/db');
const { likePattern } = require('../utils/pagination');

const schema = `
CREATE TABLE IF NOT EXISTS users (
  _id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  rollNumber TEXT NOT NULL UNIQUE COLLATE NOCASE,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  passwordHash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student','admin','teacher')),
  semester INTEGER,
  department TEXT,
  program TEXT,
  feeDefaulter INTEGER NOT NULL DEFAULT 0,
  slotStart TEXT,
  slotEnd TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);`;

// passwordHash is deliberately not in this list.
const SAFE = '_id, name, rollNumber, email, role, semester, department, program, feeDefaulter, slotStart, slotEnd';
const clean = (u) => u && { ...u, feeDefaulter: !!u.feeDefaulter };

module.exports = {
  schema,
  findById: (id) => clean(get(`SELECT ${SAFE} FROM users WHERE _id = ?`, id)),
  findByRoll: (roll) => clean(get(`SELECT ${SAFE} FROM users WHERE rollNumber = ?`, roll)),
  // Only used by login to compare the password.
  findForLogin: (login) =>
    get('SELECT _id, passwordHash FROM users WHERE rollNumber = ? OR email = ?', login, login),
  setDefaulter: (id, value) =>
    run('UPDATE users SET feeDefaulter = ?, updatedAt = ? WHERE _id = ?', value ? 1 : 0, new Date().toISOString(), id),
  searchStudents({ search, limit, offset }) {
    const p = likePattern(search);
    const where = `role = 'student' AND (name LIKE ? ESCAPE '\\' OR rollNumber LIKE ? ESCAPE '\\')`;
    const items = all(
      `SELECT ${SAFE}, (SELECT status FROM challans c WHERE c.studentId = users._id ORDER BY c._id DESC LIMIT 1) AS challanStatus
       FROM users WHERE ${where} ORDER BY rollNumber LIMIT ? OFFSET ?`, p, p, limit, offset).map(clean);
    const { total } = get(`SELECT COUNT(*) AS total FROM users WHERE ${where}`, p, p);
    return { items, total };
  },
};
