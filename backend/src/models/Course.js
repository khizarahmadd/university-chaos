const { get, all, run } = require('../config/db');

const schema = `
CREATE TABLE IF NOT EXISTS courses (
  _id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE COLLATE NOCASE,
  title TEXT NOT NULL,
  creditHours INTEGER NOT NULL,
  semester INTEGER NOT NULL,
  department TEXT NOT NULL,
  totalSeats INTEGER NOT NULL,
  enrolledCount INTEGER NOT NULL DEFAULT 0,
  teacherId INTEGER REFERENCES users(_id) ON DELETE SET NULL,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  -- last line of defence: the database itself refuses to overbook
  CHECK (enrolledCount >= 0 AND enrolledCount <= totalSeats)
);
CREATE INDEX IF NOT EXISTS idx_courses_semester ON courses(semester);`;

const FIELDS = `_id, code, title, creditHours, semester, department, totalSeats, enrolledCount,
  totalSeats - enrolledCount AS seatsRemaining, teacherId`;

module.exports = {
  schema,
  findById: (id) => get(`SELECT ${FIELDS} FROM courses WHERE _id = ?`, id),
  findByCode: (code) => get(`SELECT ${FIELDS} FROM courses WHERE code = ?`, code),
  listBySemester: (semester) => all(`SELECT ${FIELDS} FROM courses WHERE semester = ? ORDER BY code`, semester),
  listAll: () => all(`SELECT ${FIELDS} FROM courses ORDER BY semester, code`),

  // ATOMIC SEAT BOOKING. The "is there a seat?" check and the +1 are ONE SQL
  // statement, so two students can never both see the same last seat as free.
  // Returns true if a seat was taken, false if the course is full.
  reserveSeat: (id) =>
    run('UPDATE courses SET enrolledCount = enrolledCount + 1 WHERE _id = ? AND enrolledCount < totalSeats', id)
      .changes === 1,
  releaseSeat: (id) =>
    run('UPDATE courses SET enrolledCount = enrolledCount - 1 WHERE _id = ? AND enrolledCount > 0', id),
};
