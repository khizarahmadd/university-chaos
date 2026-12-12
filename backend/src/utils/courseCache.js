const Course = require('../models/Course');

// 5-second in-memory cache: when 200 students refresh the course page at the
// same moment, the database is asked once. It is cleared whenever seats change.
// Seat booking never uses this cache; it always works on the database.
const TTL_MS = 5000;
const cache = new Map(); // semester -> { at, courses }

function coursesForSemester(semester) {
  const hit = cache.get(semester);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.courses;
  const courses = Course.listBySemester(semester);
  cache.set(semester, { at: Date.now(), courses });
  return courses;
}

module.exports = { coursesForSemester, clearCourseCache: () => cache.clear() };
