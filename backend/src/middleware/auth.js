const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config/env');
const User = require('../models/User');
const AppError = require('../utils/AppError');

// Checks the JWT and puts the user on req.user. The user (and role) is read
// from the database each time, so nothing in the token can be used to gain rights.
function protect(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new AppError(401, 'Please log in first');
  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw new AppError(401, 'Your session is invalid or has expired. Please log in again');
  }
  req.user = User.findById(payload.id);
  if (!req.user) throw new AppError(401, 'This account no longer exists');
  next();
}

const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) throw new AppError(403, 'You do not have permission to do this');
  next();
};

module.exports = { protect, authorize };
