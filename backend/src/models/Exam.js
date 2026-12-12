const { get, all } = require('../config/db');

// Two kinds of rows live here:
//  - date-sheet entries: date + startTime + room are set
//  - online MCQ exams:   questions + opensAt + closesAt are set
const schema = `
CREATE TABLE IF NOT EXISTS exams (
  _id INTEGER PRIMARY KEY AUTOINCREMENT,
  courseId INTEGER NOT NULL REFERENCES courses(_id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('quiz','midterm','final')),
  date TEXT,
  startTime TEXT,
  durationMinutes INTEGER NOT NULL,
  room TEXT,
  totalMarks REAL NOT NULL,
  questions TEXT NOT NULL DEFAULT '[]',
  opensAt TEXT,
  closesAt TEXT,
  isDateSheetPublished INTEGER NOT NULL DEFAULT 0,
  isResultPublished INTEGER NOT NULL DEFAULT 0,
  revised INTEGER NOT NULL DEFAULT 0,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_exams_course ON exams(courseId);
CREATE INDEX IF NOT EXISTS idx_exams_date ON exams(date);`;

const SELECT = `SELECT e.*, c.code AS courseCode, c.title AS courseTitle, c.semester, c.creditHours, c.teacherId
  FROM exams e JOIN courses c ON c._id = e.courseId`;

// Internal shape: contains the answer key. Never send it with res.json.
const parse = (e) => e && {
  ...e,
  questions: JSON.parse(e.questions),
  isDateSheetPublished: !!e.isDateSheetPublished,
  isResultPublished: !!e.isResultPublished,
  revised: !!e.revised,
};

// Safe shape for every API response: the questions are removed completely.
function toPublic(exam) {
  const { questions, teacherId, ...rest } = exam;
  return { ...rest, questionCount: questions.length };
}

module.exports = {
  schema,
  toPublic,
  // What a student sees during the exam: no correctIndex.
  publicQuestions: (exam) =>
    exam.questions.map((q, index) => ({ index, question: q.question, options: q.options, marks: q.marks })),
  findById: (id) => parse(get(`${SELECT} WHERE e._id = ?`, id)),
  listAll: () => all(`${SELECT} ORDER BY e.date, e.startTime, e._id`).map(parse),
  listDateSheet: () => all(`${SELECT} WHERE e.date IS NOT NULL ORDER BY e.date, e.startTime, e.room`).map(parse),
  listForStudent: (studentId) =>
    all(`${SELECT} JOIN registrations r ON r.courseId = e.courseId AND r.status = 'registered'
         WHERE r.studentId = ? ORDER BY e.date, e.startTime, e.opensAt`, studentId).map(parse),
};
