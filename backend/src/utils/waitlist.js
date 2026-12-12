const Course = require('../models/Course');
const Registration = require('../models/Registration');
const Notification = require('../models/Notification');
const User = require('../models/User');
const feeBlockReason = require('./feeStatus');
const { MAX_CREDIT_HOURS } = require('../config/env');

// Gives free seats to the waitlist, oldest first. Call inside a transaction.
// A student who meanwhile became ineligible (fee or credit limit) is skipped
// and keeps the place in the queue.
module.exports = function promoteWaitlist(courseId) {
  const course = Course.findById(courseId);
  const promoted = [];
  for (const entry of Registration.waitlist(courseId)) {
    const student = User.findById(entry.studentId);
    if (feeBlockReason(student)) continue;
    if (Registration.creditHours(student._id) + course.creditHours > MAX_CREDIT_HOURS) continue;
    if (!Course.reserveSeat(courseId)) break; // full again
    Registration.setStatus(entry._id, 'registered');
    Notification.create(student._id,
      `Good news! A seat became free in ${course.code} ${course.title} and you are now registered.`);
    promoted.push(student.rollNumber);
  }
  return promoted;
};
