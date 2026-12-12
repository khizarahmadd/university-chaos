const router = require('express').Router();
const c = require('../controllers/authController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.get('/my', c.myNotifications);
router.patch('/read', c.markNotificationsRead);

module.exports = router;
