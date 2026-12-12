const Challan = require('../models/Challan');

// One rule used for registration, waitlist promotion and exams.
// Returns null when the student is clear, otherwise the reason for the block.
module.exports = function feeBlockReason(student) {
  const challan = Challan.current(student._id);
  if (!challan) return 'No fee challan has been issued for you. Please contact the fee office.';
  if (challan.status === 'generated') return 'Your fee challan is unpaid. Please pay your fee first.';
  if (challan.status === 'rejected') return 'Your fee challan was rejected. Please contact the fee office.';
  if (student.feeDefaulter) return 'You are marked as a fee defaulter. Please clear your dues with the fee office.';
  return null;
};
