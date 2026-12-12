const router = require('express').Router();
const c = require('../controllers/resultController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('student'));
router.get('/my', c.myResults);
router.get('/cgpa', c.myCgpa);

module.exports = router;
