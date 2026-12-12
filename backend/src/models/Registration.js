const { get, all, run } = require('../config/db');

const schema = `
CREATE TABLE IF NOT EXISTS registrations (
  _id INTEGER PRIMARY KEY AUTOINCREMENT,
  studentId INTEGER NOT NULL REFERENCES users(_id) ON DELETE CASCADE,
  courseId INTEGER NOT NULL REFERENCES courses(_id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('registered','waitlisted','dropped')),
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
-- A student can have only one ACTIVE row per course; dropped rows stay as history.
CREATE UNIQUE INDEX IF NOT EXISTS uq_registrations_active ON registrations(studentId, courseId) WHERE status <> 'dropped';
CREATE INDEX IF NOT EXISTS idx_registrations_course ON registrations(courseId, status);`;

module.exports = {
  schema,
  create(studentId, courseId, status) {
    const now = new Date().toISOString();
    const r = run('INSERT INTO registrations (studentId, courseId, status, createdAt, updatedAt) VALUES (?,?,?,?,?)',
      studentId, courseId, status, now, now);
    return Number(r.lastInsertRowid);
  },
  setStatus: (id, status) =>
    run('UPDATE registrations SET status = ?, updatedAt = ? WHERE _id = ?', status, new Date().toISOString(), id),
  findOwnActive: (id, studentId) =>
    get(`SELECT * FROM registrations WHERE _id = ? AND studentId = ? AND status <> 'dropped'`, id, studentId),
  findActive: (studentId, courseId) =>
    get(`SELECT * FROM registrations WHERE studentId = ? AND courseId = ? AND status <> 'dropped'`, studentId, courseId),
  isRegistered: (studentId, courseId) =>
    !!get(`SELECT 1 FROM registrations WHERE studentId = ? AND courseId = ? AND status = 'registered'`, studentId, courseId),
  creditHours: (studentId) =>
    get(`SELECT COALESCE(SUM(c.creditHours), 0) AS total FROM registrations r JOIN courses c ON c._id = r.courseId
         WHERE r.studentId = ? AND r.status = 'registered'`, studentId).total,
  // Oldest first. _id is the true order of arrival; createdAt is not exact enough,
  // because the clocks of two server processes can differ by a millisecond.
  waitlist: (courseId) =>
    all(`SELECT * FROM registrations WHERE courseId = ? AND status = 'waitlisted' ORDER BY _id`, courseId),
  waitlistPosition(courseId, registrationId) {
    return module.exports.waitlist(courseId).findIndex((r) => r._id === registrationId) + 1;
  },
  listForStudent: (studentId) =>
    all(`SELECT r._id, r.status, r.createdAt, c._id AS courseId, c.code, c.title, c.creditHours, c.semester
         FROM registrations r JOIN courses c ON c._id = r.courseId
         WHERE r.studentId = ? AND r.status <> 'dropped' ORDER BY c.code`, studentId),
  listForCourse: (courseId) =>
    all(`SELECT r._id, r.status, r.createdAt, u.rollNumber, u.name, u.email, u.semester
         FROM registrations r JOIN users u ON u._id = r.studentId
         WHERE r.courseId = ? AND r.status <> 'dropped' ORDER BY r.status, r._id`, courseId),
  registeredStudentIds: (courseId) =>
    all(`SELECT studentId FROM registrations WHERE courseId = ? AND status = 'registered'`, courseId)
      .map((r) => r.studentId),
};
