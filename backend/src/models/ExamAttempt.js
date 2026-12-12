const { get, all, run } = require('../config/db');

const schema = `
CREATE TABLE IF NOT EXISTS exam_attempts (
  _id INTEGER PRIMARY KEY AUTOINCREMENT,
  examId INTEGER NOT NULL REFERENCES exams(_id) ON DELETE CASCADE,
  studentId INTEGER NOT NULL REFERENCES users(_id) ON DELETE CASCADE,
  answers TEXT NOT NULL DEFAULT '[]',
  startedAt TEXT NOT NULL,
  submittedAt TEXT,
  score REAL,
  status TEXT NOT NULL DEFAULT 'in-progress' CHECK (status IN ('in-progress','submitted','auto-submitted')),
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  UNIQUE (examId, studentId)  -- one attempt per student
);
CREATE INDEX IF NOT EXISTS idx_attempts_status ON exam_attempts(status);`;

const parse = (a) => a && { ...a, answers: JSON.parse(a.answers) };

module.exports = {
  schema,
  find: (examId, studentId) =>
    parse(get('SELECT * FROM exam_attempts WHERE examId = ? AND studentId = ?', examId, studentId)),
  listInProgress: () => all(`SELECT * FROM exam_attempts WHERE status = 'in-progress'`).map(parse),
  countFor: (examId) => get('SELECT COUNT(*) AS n FROM exam_attempts WHERE examId = ?', examId).n,
  create(examId, studentId, answers) {
    const now = new Date().toISOString(); // server clock, never the browser's
    run(`INSERT INTO exam_attempts (examId, studentId, answers, startedAt, createdAt, updatedAt) VALUES (?,?,?,?,?,?)`,
      examId, studentId, JSON.stringify(answers), now, now, now);
  },
  saveAnswers: (id, answers) =>
    run(`UPDATE exam_attempts SET answers = ?, updatedAt = ? WHERE _id = ? AND status = 'in-progress'`,
      JSON.stringify(answers), new Date().toISOString(), id),
  finish: (id, { answers, score, status }) => {
    const now = new Date().toISOString();
    return run(`UPDATE exam_attempts SET answers = ?, score = ?, status = ?, submittedAt = ?, updatedAt = ?
                WHERE _id = ? AND status = 'in-progress'`, JSON.stringify(answers), score, status, now, now, id)
      .changes === 1;
  },
};
