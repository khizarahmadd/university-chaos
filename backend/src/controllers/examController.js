const { transaction } = require('../config/db');
const Challan = require('../models/Challan');
const Exam = require('../models/Exam');
const ExamAttempt = require('../models/ExamAttempt');
const Registration = require('../models/Registration');
const Result = require('../models/Result');
const AppError = require('../utils/AppError');
const respond = require('../utils/respond');
const feeBlockReason = require('../utils/feeStatus');
const { deadlineOf, finishAttempt } = require('../utils/examGrading');
const { id, fail } = require('../middleware/validate');

function myDateSheet(req, res) {
  const reason = feeBlockReason(req.user);
  const exams = Exam.listForStudent(req.user._id)
    .filter((e) => e.date && e.isDateSheetPublished)
    .map((e) => ({
      _id: e._id, courseCode: e.courseCode, courseTitle: e.courseTitle, title: e.title, type: e.type, date: e.date,
      startTime: e.startTime, durationMinutes: e.durationMinutes, room: e.room, totalMarks: e.totalMarks, revised: e.revised,
    }));
  let message = exams.length ? 'Your date sheet' : 'The date sheet is not published yet, or you have no exams';
  if (reason) message = Challan.current(req.user._id)?.status === 'generated' ? 'Exam entry blocked: fee unpaid' : `Exam entry blocked: ${reason}`;
  respond(res, { exams, examEntryBlocked: !!reason, reason }, message);
}

function windowStatus(exam) {
  const now = Date.now();
  if (now < Date.parse(exam.opensAt)) return 'upcoming';
  return now > Date.parse(exam.closesAt) ? 'closed' : 'open';
}

function myExams(req, res) {
  const reason = feeBlockReason(req.user);
  const exams = Exam.listForStudent(req.user._id).filter((e) => e.questions.length).map((e) => {
    const attempt = ExamAttempt.find(e._id, req.user._id);
    const status = windowStatus(e);
    const inProgress = attempt?.status === 'in-progress';
    return {
      _id: e._id, courseCode: e.courseCode, courseTitle: e.courseTitle, title: e.title, type: e.type,
      durationMinutes: e.durationMinutes, totalMarks: e.totalMarks, questionCount: e.questions.length,
      opensAt: e.opensAt, closesAt: e.closesAt, windowStatus: status,
      attempted: !!attempt, attemptStatus: attempt?.status ?? null,
      // Results stay hidden until the admin publishes them.
      score: Result.publishedMarks(e._id, req.user._id), isResultPublished: e.isResultPublished,
      feeBlocked: !!reason, canStart: !reason && status === 'open' && (!attempt || inProgress),
    };
  });
  respond(res, { exams, feeBlocked: !!reason, reason });
}

// Answers are a list in question order: [1, null, 3]. null = not answered.
function readAnswers(answers, exam) {
  if (!Array.isArray(answers) || answers.length > exam.questions.length) {
    fail(`answers must be a list with at most ${exam.questions.length} items`);
  }
  return exam.questions.map((q, i) => {
    const a = answers[i] ?? null;
    if (a !== null && !(Number.isInteger(a) && a >= 0 && a < q.options.length)) {
      fail(`Answer ${i + 1} must be null or an option number from 0 to ${q.options.length - 1}`);
    }
    return a;
  });
}

function findOnlineExam(examId) {
  const exam = Exam.findById(id(examId));
  if (!exam || !exam.questions.length) throw new AppError(404, 'Exam not found');
  return exam;
}

function start(req, res) {
  const exam = findOnlineExam(req.params.id);
  const { attempt, resumed } = transaction(() => {
    if (!Registration.isRegistered(req.user._id, exam.courseId)) {
      throw new AppError(403, `You are not registered in ${exam.courseCode}`);
    }
    const reason = feeBlockReason(req.user);
    if (reason) throw new AppError(403, reason);

    // Page refresh: return the SAME attempt with the same startedAt and the
    // saved answers, so the timer does not restart.
    const existing = ExamAttempt.find(exam._id, req.user._id);
    if (existing) {
      if (existing.status !== 'in-progress') throw new AppError(409, 'You have already attempted this exam');
      return { attempt: existing, resumed: true };
    }

    const status = windowStatus(exam);
    if (status === 'upcoming') throw new AppError(409, `This exam has not opened yet. It opens at ${exam.opensAt}`);
    if (status === 'closed') throw new AppError(409, 'This exam is closed');
    ExamAttempt.create(exam._id, req.user._id, exam.questions.map(() => null));
    return { attempt: ExamAttempt.find(exam._id, req.user._id), resumed: false };
  });

  const deadline = deadlineOf(exam, attempt);
  const now = Date.now();
  if (now > deadline) {
    transaction(() => finishAttempt(exam, attempt, attempt.answers, 'auto-submitted'));
    throw new AppError(409, 'Your time is over. Your saved answers were submitted automatically');
  }
  respond(res, {
    attemptId: attempt._id,
    exam: { _id: exam._id, title: exam.title, courseCode: exam.courseCode, durationMinutes: exam.durationMinutes, totalMarks: exam.totalMarks },
    questions: Exam.publicQuestions(exam), // no correctIndex
    answers: attempt.answers,
    startedAt: attempt.startedAt,
    deadline: new Date(deadline).toISOString(),
    serverTime: new Date(now).toISOString(),
    secondsRemaining: Math.floor((deadline - now) / 1000),
    resumed,
  }, resumed ? 'Exam resumed' : 'Exam started', resumed ? 200 : 201);
}

function findRunningAttempt(exam, studentId) {
  const attempt = ExamAttempt.find(exam._id, studentId);
  if (!attempt) throw new AppError(404, 'You have not started this exam');
  if (attempt.status !== 'in-progress') throw new AppError(409, 'This exam is already submitted');
  return attempt;
}

// Autosave while the student is answering.
function saveAnswers(req, res) {
  const exam = findOnlineExam(req.params.id);
  const answers = readAnswers(req.body.answers, exam);
  const attempt = findRunningAttempt(exam, req.user._id);
  if (Date.now() > deadlineOf(exam, attempt)) {
    transaction(() => finishAttempt(exam, attempt, attempt.answers, 'auto-submitted'));
    throw new AppError(409, 'Time is over. Your saved answers were submitted automatically');
  }
  ExamAttempt.saveAnswers(attempt._id, answers);
  respond(res, { answers }, 'Answers saved');
}

function submit(req, res) {
  const exam = findOnlineExam(req.params.id);
  const attempt = findRunningAttempt(exam, req.user._id);

  // Late: this submission is rejected. Only the answers saved in time are graded.
  if (Date.now() > deadlineOf(exam, attempt)) {
    transaction(() => finishAttempt(exam, attempt, attempt.answers, 'auto-submitted'));
    throw new AppError(409, 'Time is over, so this submission was rejected. Your saved answers were submitted automatically');
  }
  const answers = req.body.answers === undefined ? attempt.answers : readAnswers(req.body.answers, exam);
  const done = transaction(() => finishAttempt(exam, attempt, answers, 'submitted'));
  // The score is graded now but shown only after the admin publishes the results.
  respond(res, {
    status: done.status,
    submittedAt: done.submittedAt,
    totalMarks: exam.totalMarks,
    score: exam.isResultPublished ? done.score : null,
  }, exam.isResultPublished ? 'Exam submitted' : 'Exam submitted. Your result will appear when it is published');
}

module.exports = { myDateSheet, myExams, start, saveAnswers, submit };
