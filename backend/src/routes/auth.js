const router = require('express').Router();
const c = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { loginLimiter } = require('../middleware/rateLimits');

router.post('/login', loginLimiter, c.login);
router.get('/me', protect, c.me);
router.post('/logout', protect, c.logout);

module.exports = router;
