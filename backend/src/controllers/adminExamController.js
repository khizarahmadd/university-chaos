// Exams, date sheet and results for admin and teacher.
const { get, run, transaction } = require('../config/db');
const User = require('../models/User');
const Course = require('../models/Course');
const Exam = require('../models/Exam');
const ExamAttempt = require('../models/ExamAttempt');
const Registration = require('../models/Registration');
const Result = require('../models/Result');
const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const respond = require('../utils/respond');
const sendCsv = require('../utils/csv');
const { round2 } = require('../utils/grades');
const { minutes, findClashes, findAllClashes } = require('../utils/clashes');
const { closeExpiredAttempts } = require('../utils/examGrading');
const { fail, id, text, integer, number, date, time, dateTime } = require('../middleware/validate');

// A teacher may use only their own courses. Seeded courses have no teacher
// assigned, and those are open to every teacher.
const canManage = (user, teacherId) => user.role === 'admin' || !teacherId || teacherId === user._id;
function checkTeacher(user, teacherId) {
  if (!canManage(user, teacherId)) throw new AppError(403, 'This course belongs to another teacher');
}

function findExam(value) {
  const exam = Exam.findById(id(value, 'examId'));
  if (!exam) throw new AppError(404, 'Exam not found');
  return exam;
}

function notifyStudents(courseId, message) {
  for (const studentId of Registration.registeredStudentIds(courseId)) Notification.create(studentId, message);
}

const MIN_QUESTIONS = 10; // competition rule

function readQuestions(list) {
  if (!Array.isArray(list) || list.length > 200) fail('questions must be a list with at most 200 items');
  if (list.length > 0 && list.length < MIN_QUESTIONS) fail(`An online exam needs at least ${MIN_QUESTIONS} questions`);
  return list.map((q, i) => {
    const name = `Question ${i + 1}`;
    if (!q || typeof q !== 'object') fail(`${name} is not valid`);
    if (!Array.isArray(q.options) || q.options.length !== 4) fail(`${name} must have exactly 4 options`);
    return {
      question: text(q.question ?? q.text, `${name} text`, 1000),
      options: q.options.map((o, n) => text(o, `${name} option ${n + 1}`, 500)),
      correctIndex: integer(q.correctIndex, `${name} correctIndex`, 0, 3),
      marks: number(q.marks ?? 1, `${name} marks`, 0.5, 100),
    };
  });
}

// Checks the request body. When editing, missing fields keep the current value.
function readExam(body, current = {}) {
  const value = (name) => (body[name] === undefined ? current[name] : body[name]);
  const questions = body.questions === undefined ? current.questions || [] : readQuestions(body.questions);
  if (body.type === 'quiz' && !questions.length) fail(`An online exam needs at least ${MIN_QUESTIONS} questions`);
  const exam = {
    title: text(value('title'), 'title'),
    type: value('type'),
    durationMinutes: integer(value('durationMinutes'), 'durationMinutes', 1, 600),
    questions,
    date: value('date') || null,
    startTime: value('startTime') || null,
    room: value('room') || null,
    opensAt: value('opensAt') || null,
    closesAt: value('closesAt') || null,
  };
  if (!['quiz', 'midterm', 'final'].includes(exam.type)) fail('type must be quiz, midterm or final');

  if (questions.length) {
    const sum = round2(questions.reduce((total, q) => total + q.marks, 0));
    exam.totalMarks = body.totalMarks === undefined ? sum : body.totalMarks;
    if (exam.totalMarks !== sum) fail(`totalMarks must equal the sum of the question marks (${sum})`);
    exam.opensAt = dateTime(exam.opensAt, 'opensAt');
    exam.closesAt = dateTime(exam.closesAt, 'closesAt');
    if (exam.opensAt >= exam.closesAt) fail('closesAt must be after opensAt');
  } else {
    exam.totalMarks = number(value('totalMarks'), 'totalMarks', 1, 1000);
    exam.opensAt = null;
    exam.closesAt = null;
  }

  // An online exam does not need a room; everything else is on the date sheet.
  if (!questions.length || exam.date || exam.startTime || exam.room) {
    date(exam.date, 'date');
    time(exam.startTime, 'startTime');
    exam.room = text(exam.room, 'room', 50);
    if (minutes(exam.startTime) + exam.durationMinutes > 24 * 60) fail('The exam must end before midnight');
  }
  return exam;
}

function rejectClashes(exam) {
  const clashes = findClashes(exam, Exam.listDateSheet());
  if (clashes.length) throw new AppError(409, clashes.map((c) => c.message).join('; '));
}

// ---------- exams ----------
function createExam(req, res) {
  const { courseId, courseCode } = req.body;
  const examId = transaction(() => {
    const course = courseId === undefined
      ? Course.findByCode(text(courseCode, 'courseId or courseCode', 20))
      : Course.findById(id(courseId, 'courseId'));
    if (!course) throw new AppError(404, 'Course not found');
    checkTeacher(req.user, course.teacherId);
    const e = readExam(req.body);
    rejectClashes({ ...e, courseId: course._id, courseCode: course.code, semester: course.semester });
    const now = new Date().toISOString();
    const r = run(`INSERT INTO exams (courseId, title, type, date, startTime, durationMinutes, room, totalMarks, questions,
                     opensAt, closesAt, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    course._id, e.title, e.type, e.date, e.startTime, e.durationMinutes, e.room, e.totalMarks,
    JSON.stringify(e.questions), e.opensAt, e.closesAt, now, now);
    return Number(r.lastInsertRowid);
  });
  respond(res, { exam: Exam.toPublic(Exam.findById(examId)) }, 'Exam created', 201);
}

function updateExam(req, res) {
  const examId = id(req.params.id);
  transaction(() => {
    const current = findExam(examId);
    checkTeacher(req.user, current.teacherId);
    const e = readExam(req.body, current);

    const gradingChanged = JSON.stringify(e.questions) !== JSON.stringify(current.questions)
      || e.totalMarks !== current.totalMarks;
    if (gradingChanged && (ExamAttempt.countFor(examId) || get('SELECT 1 FROM results WHERE examId = ?', examId))) {
      throw new AppError(409, 'Questions and marks cannot change after students have attempted the exam');
    }
    rejectClashes({ ...current, ...e });

    // Changing something students already saw on the date sheet = revised.
    const changed = ['title', 'type', 'date', 'startTime', 'durationMinutes', 'room', 'totalMarks']
      .some((field) => e[field] !== current[field]);
    const revised = current.isDateSheetPublished && changed;
    run(`UPDATE exams SET title = ?, type = ?, date = ?, startTime = ?, durationMinutes = ?, room = ?, totalMarks = ?,
           questions = ?, opensAt = ?, closesAt = ?, revised = ?, updatedAt = ? WHERE _id = ?`,
    e.title, e.type, e.date, e.startTime, e.durationMinutes, e.room, e.totalMarks, JSON.stringify(e.questions),
    e.opensAt, e.closesAt, revised || current.revised ? 1 : 0, new Date().toISOString(), examId);
    if (revised) {
      notifyStudents(current.courseId,
        `Date sheet revised: ${current.courseCode} ${e.title} is now on ${e.date} at ${e.startTime} in room ${e.room}.`);
    }
  });
  respond(res, { exam: Exam.toPublic(Exam.findById(examId)) }, 'Exam updated');
}

function listExams(req, res) {
  closeExpiredAttempts();
  const exams = Exam.listAll().filter((e) => canManage(req.user, e.teacherId))
    .map((e) => ({ ...Exam.toPublic(e), attemptCount: ExamAttempt.countFor(e._id) }));
  respond(res, { exams });
}

// ---------- date sheet ----------
const listClashes = (req, res) => {
  const clashes = findAllClashes(Exam.listDateSheet());
  respond(res, { clashes }, clashes.length ? `${clashes.length} clash(es) found` : 'No clashes');
};

function publishDateSheet(req, res) {
  const published = transaction(() => {
    const exams = Exam.listDateSheet();
    const clashes = findAllClashes(exams);
    if (clashes.length) {
      throw new AppError(409, `The date sheet cannot be published until these clashes are fixed: ${clashes.map((c) => c.message).join('; ')}`);
    }
    const waiting = exams.filter((e) => !e.isDateSheetPublished);
    for (const e of waiting) {
      run('UPDATE exams SET isDateSheetPublished = 1, updatedAt = ? WHERE _id = ?', new Date().toISOString(), e._id);
      notifyStudents(e.courseId, `Date sheet published: ${e.courseCode} on ${e.date} at ${e.startTime} in room ${e.room}.`);
    }
    return waiting.length;
  });
  respond(res, { published }, published ? 'Date sheet published' : 'The date sheet was already published');
}

// ---------- results ----------
// Marks of a written exam (online exams are graded automatically).
function enterMarks(req, res) {
  const exam = findExam(req.body.examId);
  checkTeacher(req.user, exam.teacherId);
  if (exam.questions.length) throw new AppError(409, 'Online exams are graded automatically');
  const student = User.findByRoll(text(req.body.rollNumber, 'rollNumber', 50));
  if (!student || !Registration.isRegistered(student._id, exam.courseId)) {
    throw new AppError(404, `This student is not registered in ${exam.courseCode}`);
  }
  const result = Result.saveForExam(exam, student, number(req.body.marks, 'marks', 0, exam.totalMarks));
  respond(res, { result }, 'Marks saved');
}

function publishResults(req, res) {
  closeExpiredAttempts();
  const count = transaction(() => {
    const exam = findExam(req.body.examId);
    if (exam.isResultPublished) return 0;
    if (!get('SELECT 1 FROM results WHERE examId = ?', exam._id)) {
      throw new AppError(409, 'There are no results for this exam yet');
    }
    const now = new Date().toISOString();
    run('UPDATE exams SET isResultPublished = 1, updatedAt = ? WHERE _id = ?', now, exam._id);
    const { changes } = run('UPDATE results SET isPublished = 1, publishedAt = ?, updatedAt = ? WHERE examId = ?', now, now, exam._id);
    return changes;
  });
  respond(res, { published: count }, count ? `${count} result(s) published` : 'These results were already published');
}

function correctResult(req, res) {
  const resultId = id(req.params.resultId, 'resultId');
  const result = Result.findById(resultId);
  if (!result) throw new AppError(404, 'Result not found');
  const updated = Result.correctMarks(result, number(req.body.marks, 'marks', 0, result.totalMarks));
  respond(res, { result: updated }, 'Marks corrected. GPA and CGPA now use the new marks');
}

function readCourseResults(req) {
  const course = Course.findById(id(req.params.courseId, 'courseId'));
  if (!course) throw new AppError(404, 'Course not found');
  checkTeacher(req.user, course.teacherId);
  let results = Result.listForCourse(course._id);
  if (req.query.examId !== undefined) {
    const examId = id(req.query.examId, 'examId');
    results = results.filter((r) => r.examId === examId);
  }
  return { course, results };
}

// Average, highest and lowest are percentages, so a quiz out of 10 and a final
// out of 100 can be compared.
function courseResults(req, res) {
  const { course, results } = readCourseResults(req);
  const values = results.map((r) => r.percentage);
  const statistics = values.length
    ? {
      count: values.length,
      average: round2(values.reduce((a, b) => a + b, 0) / values.length),
      highest: Math.max(...values),
      lowest: Math.min(...values),
    }
    : { count: 0, average: null, highest: null, lowest: null };
  respond(res, { course, ...statistics, results });
}

function exportResults(req, res) {
  const { course, results } = readCourseResults(req);
  sendCsv(res, `results-${course._id}.csv`,
    ['rollNumber', 'name', 'semester', 'examTitle', 'marks', 'totalMarks', 'percentage', 'grade', 'gradePoints', 'isPublished'], results);
}

module.exports = {
  createExam, updateExam, listExams, listClashes, publishDateSheet, enterMarks, publishResults, correctResult,
  courseResults, exportResults,
};
