const { get, run } = require('../config/db');

const schema = `
CREATE TABLE IF NOT EXISTS challans (
  _id INTEGER PRIMARY KEY AUTOINCREMENT,
  challanNumber TEXT NOT NULL UNIQUE COLLATE NOCASE,
  studentId INTEGER NOT NULL REFERENCES users(_id) ON DELETE CASCADE,
  term TEXT NOT NULL,
  semester INTEGER NOT NULL,
  amount INTEGER NOT NULL,
  dueDate TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'generated' CHECK (status IN ('generated','paid','rejected')),
  paidAt TEXT,
  verificationCode TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_challans_status ON challans(status);
CREATE INDEX IF NOT EXISTS idx_challans_student ON challans(studentId);
-- one live challan per student and term (a rejected one can be re-issued)
CREATE UNIQUE INDEX IF NOT EXISTS uq_challans_live ON challans(studentId, term) WHERE status <> 'rejected';`;

const FIELDS = `_id, challanNumber, studentId, term, semester, amount, dueDate, status, paidAt,
  verificationCode, createdAt`;

module.exports = {
  schema,
  findById: (id) => get(`SELECT ${FIELDS} FROM challans WHERE _id = ?`, id),
  findOwn: (id, studentId) => get(`SELECT ${FIELDS} FROM challans WHERE _id = ? AND studentId = ?`, id, studentId),
  current: (studentId) =>
    get(`SELECT ${FIELDS} FROM challans WHERE studentId = ? ORDER BY _id DESC LIMIT 1`, studentId),
  findByNumber: (number) =>
    get(`SELECT c.*, u.name AS studentName, u.rollNumber FROM challans c JOIN users u ON u._id = c.studentId
         WHERE c.challanNumber = ?`, number),

  // IDEMPOTENT PAYMENT. Only a challan that is still "generated" is changed.
  // A second click matches 0 rows, so paidAt and the code are never replaced.
  markPaid: (id, studentId, code, now) =>
    run(`UPDATE challans SET status = 'paid', paidAt = ?, verificationCode = ?, updatedAt = ?
         WHERE _id = ? AND studentId = ? AND status = 'generated'`, now, code, now, id, studentId).changes === 1,
};
