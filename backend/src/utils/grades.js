const scale = require('../../data/grading_scale.json'); // sorted from highest minMarks to lowest

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function gradeFor(marks, totalMarks) {
  const percentage = (marks / totalMarks) * 100;
  const { grade, gradePoints } = scale.find((row) => percentage >= row.minMarks);
  return { percentage: round2(percentage), grade, gradePoints };
}

// Always calculated from the result rows, never stored, so a corrected mark
// changes the CGPA immediately.
// CGPA = sum(gradePoints x creditHours) / sum(creditHours)
function calculateGpa(results) {
  // A course can have several published exams (quiz + final). Their marks are
  // added together first so the course's credit hours are counted only once.
  const courses = new Map();
  for (const r of results) {
    const key = `${r.semester}|${r.courseCode}`;
    const c = courses.get(key) || { semester: r.semester, creditHours: r.creditHours, marks: 0, totalMarks: 0 };
    c.marks += r.marks;
    c.totalMarks += r.totalMarks;
    courses.set(key, c);
  }

  const bySemester = new Map();
  const overall = { points: 0, hours: 0 };
  for (const c of courses.values()) {
    const points = gradeFor(c.marks, c.totalMarks).gradePoints * c.creditHours;
    const s = bySemester.get(c.semester) || { points: 0, hours: 0 };
    s.points += points;
    s.hours += c.creditHours;
    bySemester.set(c.semester, s);
    overall.points += points;
    overall.hours += c.creditHours;
  }

  const gpa = ({ points, hours }) => (hours ? round2(points / hours) : 0);
  const running = { points: 0, hours: 0 }; // CGPA up to and including each semester
  return {
    semesters: [...bySemester]
      .sort((a, b) => a[0] - b[0])
      .map(([semester, s]) => {
        running.points += s.points;
        running.hours += s.hours;
        return { semester, creditHours: s.hours, gpa: gpa(s), runningCgpa: gpa(running) };
      }),
    totalCreditHours: overall.hours,
    cgpa: gpa(overall),
  };
}

module.exports = { scale, gradeFor, calculateGpa, round2 };
