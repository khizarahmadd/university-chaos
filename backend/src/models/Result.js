const { get, all, run } = require('../config/db');
const { gradeFor } = require('../utils/grades');

// courseCode, courseTitle and creditHours are stored here because old results
// belong to courses that are not offered this term (courseId is then NULL).
const schema = `
CREATE TABLE IF NOT EXISTS results (
  _id INTEGER PRIMARY KEY AUTOINCREMENT,
  examId INTEGER REFERENCES exams(_id) ON DELETE SET NULL,
  studentId INTEGER NOT NULL REFERENCES users(_id) ON DELETE CASCADE,
  courseId INTEGER REFERENCES courses(_id) ON DELETE SET NULL,
  courseCode TEXT NOT NULL,
  courseTitle TEXT NOT NULL,
  creditHours INTEGER NOT NULL,
  semester INTEGER NOT NULL,
  marks REAL NOT NULL,
  totalMarks REAL NOT NULL,
  percentage REAL NOT NULL,
  grade TEXT NOT NULL,
  gradePoints REAL NOT NULL,
  isPublished INTEGER NOT NULL DEFAULT 0,
  publishedAt TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  UNIQUE (examId, studentId)
);
CREATE INDEX IF NOT EXISTS idx_results_student ON results(studentId, isPublished);
CREATE INDEX IF NOT EXISTS idx_results_course ON results(courseId);`;

const clean = (r) => r && { ...r, isPublished: !!r.isPublished };

module.exports = {
  schema,
  findById: (id) => clean(get('SELECT * FROM results WHERE _id = ?', id)),
  // The current marks, including corrections made by the admin.
  publishedMarks: (examId, studentId) =>
    get('SELECT marks FROM results WHERE examId = ? AND studentId = ? AND isPublished = 1', examId, studentId)?.marks ?? null,
  publishedFor: (studentId) =>
    all(`SELECT r._id, r.semester, r.courseCode, r.courseTitle, r.creditHours, r.marks, r.totalMarks, r.percentage,
                r.grade, r.gradePoints, r.publishedAt, e.title AS examTitle, e.type AS examType
         FROM results r LEFT JOIN exams e ON e._id = r.examId
         WHERE r.studentId = ? AND r.isPublished = 1 ORDER BY r.semester, r.courseCode, r._id`, studentId),
  listForCourse: (courseId) =>
    all(`SELECT r._id, u.rollNumber, u.name, r.semester, r.examId, e.title AS examTitle, r.marks, r.totalMarks,
                r.percentage, r.grade, r.gradePoints, r.isPublished
         FROM results r JOIN users u ON u._id = r.studentId LEFT JOIN exams e ON e._id = r.examId
         WHERE r.courseId = ? ORDER BY u.rollNumber, r._id`, courseId).map(clean),

  // Creates or replaces one student's result for one exam.
  saveForExam(exam, student, marks) {
    const now = new Date().toISOString();
    const g = gradeFor(marks, exam.totalMarks);
    // If results of this exam are already published, a late result is published too.
    const published = exam.isResultPublished ? 1 : 0;
    run(`INSERT INTO results (examId, studentId, courseId, courseCode, courseTitle, creditHours, semester, marks,
           totalMarks, percentage, grade, gradePoints, isPublished, publishedAt, createdAt, updatedAt)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
         ON CONFLICT (examId, studentId) DO UPDATE SET marks = excluded.marks, totalMarks = excluded.totalMarks,
           percentage = excluded.percentage, grade = excluded.grade, gradePoints = excluded.gradePoints,
           updatedAt = excluded.updatedAt`,
    exam._id, student._id, exam.courseId, exam.courseCode, exam.courseTitle, exam.creditHours, student.semester,
    marks, exam.totalMarks, g.percentage, g.grade, g.gradePoints, published, published ? now : null, now, now);
    return clean(get('SELECT * FROM results WHERE examId = ? AND studentId = ?', exam._id, student._id));
  },
  correctMarks(result, marks) {
    const g = gradeFor(marks, result.totalMarks);
    run('UPDATE results SET marks = ?, percentage = ?, grade = ?, gradePoints = ?, updatedAt = ? WHERE _id = ?',
      marks, g.percentage, g.grade, g.gradePoints, new Date().toISOString(), result._id);
    return module.exports.findById(result._id);
  },
};
