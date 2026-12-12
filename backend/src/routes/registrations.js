const router = require('express').Router();
const c = require('../controllers/registrationController');
const { protect, authorize } = require('../middleware/auth');
const { registrationLimiter } = require('../middleware/rateLimits');

router.use(protect, authorize('student'));
router.post('/', registrationLimiter, c.register);
router.get('/my', c.myRegistrations);
router.delete('/:id', c.drop);

module.exports = router;
