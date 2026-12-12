const Result = require('../models/Result');
const respond = require('../utils/respond');
const { calculateGpa, scale } = require('../utils/grades');

function myResults(req, res) {
  const published = Result.publishedFor(req.user._id);
  const gpa = calculateGpa(published);
  const groups = new Map();
  for (const result of published) {
    if (!groups.has(result.semester)) groups.set(result.semester, []);
    groups.get(result.semester).push(result);
  }
  respond(res, {
    semesters: gpa.semesters.map((s) => ({ ...s, results: groups.get(s.semester) })),
    cgpa: gpa.cgpa,
    gradingScale: scale,
  });
}

const myCgpa = (req, res) =>
  respond(res, { ...calculateGpa(Result.publishedFor(req.user._id)), gradingScale: scale });

module.exports = { myResults, myCgpa };
