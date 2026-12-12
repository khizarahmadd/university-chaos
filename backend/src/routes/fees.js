const router = require('express').Router();
const c = require('../controllers/feeController');
const { protect, authorize } = require('../middleware/auth');
const { verifyLimiter } = require('../middleware/rateLimits');

router.get('/verify/:challanNumber', verifyLimiter, c.verify); // public
router.get('/my-challan', protect, authorize('student'), c.myChallan);
router.post('/pay/:challanId', protect, authorize('student'), c.pay);

module.exports = router;
