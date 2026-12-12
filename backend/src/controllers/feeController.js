const Challan = require('../models/Challan');
const AppError = require('../utils/AppError');
const respond = require('../utils/respond');
const verificationCode = require('../utils/verificationCode');
const { id, text } = require('../middleware/validate');

function myChallan(req, res) {
  const challan = Challan.current(req.user._id);
  if (!challan) throw new AppError(404, 'No fee challan has been issued for you');
  respond(res, { challan });
}

// Idempotent: clicking Pay twice gives the same paid challan and the same code.
function pay(req, res) {
  const challanId = id(req.params.challanId, 'challanId');
  const paidNow = Challan.markPaid(challanId, req.user._id, verificationCode(), new Date().toISOString());

  const challan = Challan.findOwn(challanId, req.user._id);
  // Someone else's challan gets the same answer as one that does not exist.
  if (!challan) throw new AppError(404, 'Challan not found');
  if (challan.status === 'rejected') throw new AppError(409, 'This challan was rejected and cannot be paid');
  respond(res, { challan, alreadyPaid: !paidNow }, paidNow ? 'Payment successful' : 'This challan is already paid');
}

// Public page: is this challan real?
function verify(req, res) {
  const number = text(req.params.challanNumber, 'Challan number', 50);
  const code = typeof req.query.code === 'string' ? req.query.code.trim().toUpperCase() : '';
  const challan = Challan.findByNumber(number);

  const answer = (result, status, message, details = {}) =>
    respond(res, { result, status, genuine: result === 'GENUINE_PAID', challanNumber: number, ...details }, message);

  if (!challan) return answer('NOT_FOUND', 'invalid', 'Fake challan: this number does not exist');
  if (challan.status === 'rejected') return answer('REJECTED', 'rejected', 'This challan was rejected by the university');
  if (challan.status === 'generated') return answer('UNPAID', 'unpaid', 'This challan has not been paid');
  if (code !== challan.verificationCode) return answer('INVALID_CODE', 'invalid', 'The verification code is wrong');

  // Personal details are shown only when number AND code are both correct.
  return answer('GENUINE_PAID', 'paid', 'Genuine challan, fee is paid', {
    studentName: challan.studentName,
    rollNumber: challan.rollNumber,
    amount: challan.amount,
    term: challan.term,
    semester: challan.semester,
    paidAt: challan.paidAt,
  });
}

module.exports = { myChallan, pay, verify };
