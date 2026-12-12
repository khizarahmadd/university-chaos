const Registration = require('../models/Registration');
const RegistrationWindow = require('../models/RegistrationWindow');
const respond = require('../utils/respond');
const { coursesForSemester } = require('../utils/courseCache');
const { readPaging, pageInfo } = require('../utils/pagination');

function listCourses(req, res) {
  const { _id: studentId, semester, slotStart, slotEnd } = req.user;
  const paging = readPaging(req.query, 20);
  const search = paging.search.toLowerCase();

  // The course list comes from the 5-second cache; "my status" is always live.
  const matching = coursesForSemester(semester).filter(
    (c) => c.code.toLowerCase().includes(search) || c.title.toLowerCase().includes(search));
  const mine = new Map(Registration.listForStudent(studentId).map((r) => [r.courseId, r]));

  const courses = matching.slice(paging.offset, paging.offset + paging.limit).map((course) => {
    const r = mine.get(course._id);
    return {
      ...course,
      registrationStatus: r ? r.status : null, // registered | waitlisted | null
      registrationId: r ? r._id : null,
    };
  });

  respond(res, {
    courses,
    pagination: pageInfo(paging, matching.length),
    window: RegistrationWindow.find(semester) || null,
    slot: { slotStart, slotEnd },
  });
}

module.exports = { listCourses };
