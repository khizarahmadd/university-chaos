const router = require('express').Router();
const c = require('../controllers/courseController');
const { protect, authorize } = require('../middleware/auth');

router.get('/', protect, authorize('student'), c.listCourses);

module.exports = router;
