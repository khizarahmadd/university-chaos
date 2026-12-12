const { transaction } = require('../config/db');
const { MAX_CREDIT_HOURS, ENFORCE_SLOTS } = require('../config/env');
const Course = require('../models/Course');
const Registration = require('../models/Registration');
const RegistrationWindow = require('../models/RegistrationWindow');
const AppError = require('../utils/AppError');
const respond = require('../utils/respond');
const feeBlockReason = require('../utils/feeStatus');
const promoteWaitlist = require('../utils/waitlist');
const { clearCourseCache } = require('../utils/courseCache');
const { id } = require('../middleware/validate');

function register(req, res) {
  const student = req.user;
  const courseId = id(req.body.courseId, 'courseId');

  // All checks, the seat and the registration row are one transaction. If
  // anything fails after the seat is taken, ROLLBACK gives the seat back.
  const registration = transaction(() => {
    const course = Course.findById(courseId);
    if (!course) throw new AppError(404, 'Course not found');

    // 1. Registration window (of the student's semester and the course's semester)
    if (!RegistrationWindow.isOpen(student.semester) || !RegistrationWindow.isOpen(course.semester)) {
      throw new AppError(409, 'The registration window is closed');
    }
    if (course.semester > student.semester) {
      throw new AppError(403, `${course.code} is a semester ${course.semester} course and you are in semester ${student.semester}`);
    }

    // 2. Fee paid and not a defaulter
    const blocked = feeBlockReason(student);
    if (blocked) throw new AppError(403, blocked);

    // 3. Not already in this course
    const existing = Registration.findActive(student._id, courseId);
    if (existing) throw new AppError(409, `You are already ${existing.status} in ${course.code}`);

    // 4. Credit limit
    const hours = Registration.creditHours(student._id);
    if (hours + course.creditHours > MAX_CREDIT_HOURS) {
      throw new AppError(409, `Credit limit exceeded: you have ${hours} credit hours and ${course.code} has `
        + `${course.creditHours}, but the maximum is ${MAX_CREDIT_HOURS}`);
    }

    // 5. Staggered time slot: no early access (only when ENFORCE_SLOTS=true).
    // A student who missed the slot can still register while the window is open.
    if (ENFORCE_SLOTS && Date.now() < Date.parse(student.slotStart)) {
      throw new AppError(409, `Your registration slot has not started yet. It starts at ${student.slotStart}`);
    }

    // Take a seat atomically (see Course.reserveSeat). No seat -> waitlist.
    const status = Course.reserveSeat(courseId) ? 'registered' : 'waitlisted';
    const _id = Registration.create(student._id, courseId, status);
    return {
      _id, courseId, code: course.code, title: course.title, creditHours: course.creditHours, status,
      position: status === 'waitlisted' ? Registration.waitlistPosition(courseId, _id) : null,
    };
  });

  clearCourseCache();
  const message = registration.status === 'registered'
    ? `You are registered in ${registration.code}`
    : `${registration.code} is full. You are number ${registration.position} on the waitlist`;
  respond(res, { status: registration.status, position: registration.position, registration }, message, 201);
}

const summary = (studentId) => {
  const list = Registration.listForStudent(studentId);
  return {
    registered: list.filter((r) => r.status === 'registered'),
    waitlisted: list.filter((r) => r.status === 'waitlisted')
      .map((r) => ({ ...r, position: Registration.waitlistPosition(r.courseId, r._id) })),
    totalCreditHours: Registration.creditHours(studentId),
    maxCreditHours: MAX_CREDIT_HOURS,
  };
};

function drop(req, res) {
  const registrationId = id(req.params.id);
  transaction(() => {
    const registration = Registration.findOwnActive(registrationId, req.user._id);
    if (!registration) throw new AppError(404, 'Registration not found');
    const course = Course.findById(registration.courseId);
    if (!RegistrationWindow.isOpen(req.user.semester) || !RegistrationWindow.isOpen(course.semester)) {
      throw new AppError(409, 'The registration window is closed, so courses cannot be dropped');
    }
    Registration.setStatus(registrationId, 'dropped');
    // Leaving the waitlist frees no seat; leaving the course does.
    if (registration.status === 'registered') {
      Course.releaseSeat(course._id);
      promoteWaitlist(course._id);
    }
  });
  clearCourseCache();
  respond(res, summary(req.user._id), 'Course dropped');
}

const myRegistrations = (req, res) => respond(res, summary(req.user._id));

module.exports = { register, drop, myRegistrations };
