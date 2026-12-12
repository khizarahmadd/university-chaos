const { transaction } = require('../config/db');
const Exam = require('../models/Exam');
const ExamAttempt = require('../models/ExamAttempt');
const Result = require('../models/Result');
const User = require('../models/User');
const AppError = require('./AppError');

// EXAM TIMER. The deadline is always calculated from the server's startedAt, so
// refreshing the page or changing the PC clock cannot give extra time.
// It is also capped by the moment the exam window closes.
const deadlineOf = (exam, attempt) =>
  Math.min(Date.parse(attempt.startedAt) + exam.durationMinutes * 60000, Date.parse(exam.closesAt));

const scoreOf = (exam, answers) =>
  exam.questions.reduce((sum, q, i) => sum + (answers[i] === q.correctIndex ? q.marks : 0), 0);

// Grades an attempt and stores its Result. Call inside a transaction.
function finishAttempt(exam, attempt, answers, status) {
  const score = scoreOf(exam, answers);
  // finish() changes the row only while it is "in-progress", so of two submits
  // at the same moment only the first one is graded.
  if (!ExamAttempt.finish(attempt._id, { answers, score, status })) {
    throw new AppError(409, 'This exam is already submitted');
  }
  Result.saveForExam(exam, User.findById(attempt.studentId), score);
  return ExamAttempt.find(exam._id, attempt.studentId);
}

// Auto-submits attempts whose time is over, with the answers saved so far.
// Covers students who closed the browser. Runs on a timer in server.js.
function closeExpiredAttempts() {
  if (!ExamAttempt.listInProgress().length) return;
  transaction(() => {
    for (const attempt of ExamAttempt.listInProgress()) {
      const exam = Exam.findById(attempt.examId);
      if (Date.now() > deadlineOf(exam, attempt)) finishAttempt(exam, attempt, attempt.answers, 'auto-submitted');
    }
  });
}

module.exports = { deadlineOf, finishAttempt, closeExpiredAttempts };
