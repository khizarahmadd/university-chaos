const { get } = require('../config/db');

const minutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

// Two time ranges overlap when each one starts before the other one ends.
function overlaps(a, b) {
  if (!a.date || a.date !== b.date) return false;
  const aStart = minutes(a.startTime);
  const bStart = minutes(b.startTime);
  return aStart < bStart + b.durationMinutes && bStart < aStart + a.durationMinutes;
}

const sharedStudents = (courseA, courseB) =>
  get(`SELECT COUNT(*) AS n FROM registrations a JOIN registrations b ON b.studentId = a.studentId
       WHERE a.courseId = ? AND b.courseId = ? AND a.status = 'registered' AND b.status = 'registered'`,
  courseA, courseB).n;

// Checks one exam against a list of others; returns every clash found.
function findClashes(exam, others) {
  const clashes = [];
  for (const other of others) {
    if (other._id === exam._id || !overlaps(exam, other)) continue;
    const when = `${other.date} ${other.startTime}`;
    const pair = { examIds: [exam._id ?? null, other._id], courses: [exam.courseCode, other.courseCode], when };
    if (exam.room.toLowerCase() === other.room.toLowerCase()) {
      clashes.push({ ...pair, type: 'room',
        message: `Room clash: ${exam.courseCode} and ${other.courseCode} both use ${other.room} at ${when}` });
    }
    // Students of one semester take its courses together, so two exams of the same
    // semester clash even before anybody has registered. Across semesters, look
    // for students who are registered in both courses.
    const n = sharedStudents(exam.courseId, other.courseId);
    if (exam.semester === other.semester || n > 0) {
      const who = exam.semester === other.semester ? `semester ${exam.semester} students` : `${n} student(s)`;
      clashes.push({ ...pair, type: 'student',
        message: `Student clash: ${who} would have ${exam.courseCode} and ${other.courseCode} at the same time (${when})` });
    }
  }
  return clashes;
}

// Every pair in the whole date sheet, each pair reported once.
const findAllClashes = (exams) => exams.flatMap((exam, i) => findClashes(exam, exams.slice(i + 1)));

module.exports = { minutes, findClashes, findAllClashes };
