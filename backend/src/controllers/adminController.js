// Dashboard, challans, students, courses and registration window.
const { get, all, run, transaction } = require('../config/db');
const User = require('../models/User');
const Course = require('../models/Course');
const Challan = require('../models/Challan');
const Registration = require('../models/Registration');
const RegistrationWindow = require('../models/RegistrationWindow');
const AppError = require('../utils/AppError');
const respond = require('../utils/respond');
const sendCsv = require('../utils/csv');
const challanNumber = require('../utils/challanNumber');
const promoteWaitlist = require('../utils/waitlist');
const { clearCourseCache } = require('../utils/courseCache');
const { readPaging, pageInfo } = require('../utils/pagination');
const { fail, id, text, integer, bool, date } = require('../middleware/validate');

const NEARLY_FULL = 5;

function findCourse(value) {
  const course = Course.findById(id(value, 'courseId'));
  if (!course) throw new AppError(404, 'Course not found');
  return course;
}

// ---------- dashboard ----------
function stats(req, res) {
  const count = (sql, ...params) => get(sql, ...params).n;
  const challans = (status) => count('SELECT COUNT(*) AS n FROM challans WHERE status = ?', status);
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  const tomorrow = new Date(midnight);
  tomorrow.setDate(tomorrow.getDate() + 1);
  respond(res, {
    totalStudents: count(`SELECT COUNT(*) AS n FROM users WHERE role = 'student'`),
    challansPaid: challans('paid'),
    challansUnpaid: challans('generated'),
    challansRejected: challans('rejected'),
    registrationsToday: count(
      `SELECT COUNT(*) AS n FROM registrations WHERE status = 'registered' AND createdAt >= ? AND createdAt < ?`,
      midnight.toISOString(), tomorrow.toISOString()),
    totalCourses: count('SELECT COUNT(*) AS n FROM courses'),
    nearlyFullCourses: Course.listAll().filter((c) => c.seatsRemaining <= NEARLY_FULL),
  });
}

// ---------- challans ----------
function listChallans(req, res) {
  const paging = readPaging(req.query);
  const status = req.query.status === 'unpaid' ? 'generated' : req.query.status || null;
  if (status && !['generated', 'paid', 'rejected'].includes(status)) fail('status must be paid, generated or rejected');
  const challans = all(
    `SELECT c._id, c.challanNumber, u.rollNumber, u.name AS studentName, c.term, c.semester, c.amount, c.dueDate, c.status, c.paidAt
     FROM challans c JOIN users u ON u._id = c.studentId WHERE c.status = COALESCE(?, c.status)
     ORDER BY c.challanNumber LIMIT ? OFFSET ?`, status, paging.limit, paging.offset);
  const { total } = get('SELECT COUNT(*) AS total FROM challans WHERE status = COALESCE(?, status)', status);
  respond(res, { challans, pagination: pageInfo(paging, total) });
}

// Issues a challan, for example a new one after the old one was rejected.
function createChallan(req, res) {
  const rollNumber = text(req.body.rollNumber, 'rollNumber', 50);
  const amount = integer(req.body.amount, 'amount', 1, 10000000);
  const dueDate = date(req.body.dueDate, 'dueDate');
  const term = req.body.term === undefined ? 'Spring 2027' : text(req.body.term, 'term', 50);
  const challan = transaction(() => {
    const student = User.findByRoll(rollNumber);
    if (!student || student.role !== 'student') throw new AppError(404, 'Student not found');
    if (get(`SELECT 1 FROM challans WHERE studentId = ? AND term = ? AND status <> 'rejected'`, student._id, term)) {
      throw new AppError(409, `${student.rollNumber} already has an active challan for ${term}`);
    }
    const now = new Date().toISOString();
    const r = run(`INSERT INTO challans (challanNumber, studentId, term, semester, amount, dueDate, createdAt, updatedAt)
                   VALUES (?,?,?,?,?,?,?,?)`,
    challanNumber(), student._id, term, student.semester, amount, dueDate, now, now);
    return Challan.findById(Number(r.lastInsertRowid));
  });
  respond(res, { challan }, 'Challan generated', 201);
}

function rejectChallan(req, res) {
  const challanId = id(req.params.id);
  const changed = run(`UPDATE challans SET status = 'rejected', updatedAt = ? WHERE _id = ? AND status <> 'rejected'`,
    new Date().toISOString(), challanId).changes;
  const challan = Challan.findById(challanId);
  if (!challan) throw new AppError(404, 'Challan not found');
  if (!changed) throw new AppError(409, 'This challan is already rejected');
  respond(res, { challan }, 'Challan rejected');
}

// ---------- students ----------
function listStudents(req, res) {
  const paging = readPaging(req.query);
  const { items, total } = User.searchStudents(paging);
  respond(res, { students: items, pagination: pageInfo(paging, total) });
}

function setDefaulter(req, res) {
  const student = User.findById(id(req.params.id));
  if (!student || student.role !== 'student') throw new AppError(404, 'Student not found');
  User.setDefaulter(student._id, bool(req.body.feeDefaulter, 'feeDefaulter'));
  respond(res, { student: User.findById(student._id) }, 'Defaulter status updated');
}

// ---------- courses ----------
// A teacher sees only courses they may manage (their own or unassigned ones).
const listCourses = (req, res) => respond(res, {
  courses: Course.listAll().filter((c) => req.user.role === 'admin' || !c.teacherId || c.teacherId === req.user._id),
});

function readCourse(body, current = {}) {
  const value = (name) => (body[name] === undefined ? current[name] : body[name]);
  const teacherId = value('teacherId') ?? null;
  if (teacherId !== null && User.findById(id(teacherId, 'teacherId'))?.role !== 'teacher') fail('teacherId is not a teacher');
  return {
    code: text(value('code'), 'code', 20).toUpperCase(),
    title: text(value('title'), 'title'),
    creditHours: integer(value('creditHours'), 'creditHours', 1, 6),
    semester: integer(value('semester'), 'semester', 1, 8),
    department: text(value('department') ?? 'Computing', 'department'),
    totalSeats: integer(value('totalSeats'), 'totalSeats', 1, 1000),
    teacherId: teacherId === null ? null : Number(teacherId),
  };
}

function checkCodeFree(code, ownId) {
  const other = Course.findByCode(code);
  if (other && other._id !== ownId) throw new AppError(409, `Course code ${code} already exists`);
}

function createCourse(req, res) {
  const c = readCourse(req.body);
  checkCodeFree(c.code);
  const now = new Date().toISOString();
  const r = run(`INSERT INTO courses (code, title, creditHours, semester, department, totalSeats, teacherId, createdAt, updatedAt)
                 VALUES (?,?,?,?,?,?,?,?,?)`,
  c.code, c.title, c.creditHours, c.semester, c.department, c.totalSeats, c.teacherId, now, now);
  clearCourseCache();
  respond(res, { course: Course.findById(Number(r.lastInsertRowid)) }, 'Course created', 201);
}

function updateCourse(req, res) {
  const courseId = id(req.params.id);
  const promoted = transaction(() => {
    const current = findCourse(courseId);
    const c = readCourse(req.body, current);
    checkCodeFree(c.code, courseId);
    if (c.totalSeats < current.enrolledCount) {
      throw new AppError(409, `totalSeats cannot be less than the ${current.enrolledCount} students already enrolled`);
    }
    if (c.creditHours !== current.creditHours && current.enrolledCount > 0) {
      throw new AppError(409, 'Credit hours cannot change while students are enrolled');
    }
    run(`UPDATE courses SET code = ?, title = ?, creditHours = ?, semester = ?, department = ?, totalSeats = ?,
           teacherId = ?, updatedAt = ? WHERE _id = ?`,
    c.code, c.title, c.creditHours, c.semester, c.department, c.totalSeats, c.teacherId, new Date().toISOString(), courseId);
    return promoteWaitlist(courseId); // new seats go to the waitlist first
  });
  clearCourseCache();
  respond(res, { course: Course.findById(courseId), promotedFromWaitlist: promoted }, 'Course updated');
}

function deleteCourse(req, res) {
  const courseId = id(req.params.id);
  transaction(() => {
    const course = findCourse(courseId);
    if (Registration.listForCourse(courseId).length) {
      throw new AppError(409, `${course.code} has registered or waitlisted students and cannot be deleted`);
    }
    if (get('SELECT 1 FROM results r JOIN exams e ON e._id = r.examId WHERE e.courseId = ?', courseId)) {
      throw new AppError(409, `${course.code} has exam results and cannot be deleted`);
    }
    run('DELETE FROM courses WHERE _id = ?', courseId); // its exams are removed too (ON DELETE CASCADE)
  });
  clearCourseCache();
  respond(res, null, 'Course deleted');
}

// ---------- registration window ----------
const listWindows = (req, res) => respond(res, { windows: RegistrationWindow.list() });

function setWindow(req, res) {
  const isOpen = bool(req.body.isOpen, 'isOpen');
  const semester = req.body.semester === undefined ? null : integer(req.body.semester, 'semester', 1, 8);
  if (!RegistrationWindow.setOpen(isOpen, semester)) throw new AppError(404, `There is no window for semester ${semester}`);
  respond(res, { windows: RegistrationWindow.list() },
    `Registration ${isOpen ? 'opened' : 'closed'} for ${semester ? `semester ${semester}` : 'all semesters'}`);
}

// ---------- registrations per course ----------
function courseRegistrations(req, res) {
  const course = findCourse(req.params.courseId);
  const registrations = Registration.listForCourse(course._id);
  respond(res, { course, registrations });
}

function exportRegistrations(req, res) {
  const course = findCourse(req.params.courseId);
  sendCsv(res, `registrations-${course._id}.csv`, ['rollNumber', 'name', 'email', 'semester', 'status', 'createdAt'],
    Registration.listForCourse(course._id));
}

module.exports = {
  stats, listChallans, createChallan, rejectChallan, listStudents, setDefaulter, listCourses, createCourse,
  updateCourse, deleteCourse, listWindows, setWindow, courseRegistrations, exportRegistrations,
};
