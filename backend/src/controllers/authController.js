const User = require('../models/User');
const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const checkPassword = require('../utils/checkPassword');
const generateToken = require('../utils/generateToken');
const respond = require('../utils/respond');
const { text } = require('../middleware/validate');

async function login(req, res) {
  // "rollNumber" may also contain the email address.
  const loginName = text(req.body.rollNumber ?? req.body.email, 'Roll number or email');
  const { password } = req.body;
  if (typeof password !== 'string' || !password) throw new AppError(400, 'Password is required');

  const found = User.findForLogin(loginName);
  // Same message for both cases, so nobody can find out which accounts exist.
  if (!found || !(await checkPassword(password, found.passwordHash))) {
    throw new AppError(401, 'Wrong roll number/email or password');
  }
  respond(res, { token: generateToken(found._id), user: User.findById(found._id) }, 'Login successful');
}

const me = (req, res) => respond(res, { user: req.user });

// JWTs are stateless: the client logs out by deleting its token.
const logout = (req, res) => respond(res, null, 'Logged out');

const myNotifications = (req, res) => {
  const notifications = Notification.listFor(req.user._id);
  respond(res, { notifications, unread: notifications.filter((n) => !n.isRead).length });
};

const markNotificationsRead = (req, res) => {
  Notification.markAllRead(req.user._id);
  respond(res, null, 'Notifications marked as read');
};

module.exports = { login, me, logout, myNotifications, markNotificationsRead };
