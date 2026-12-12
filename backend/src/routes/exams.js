const router = require('express').Router();
const c = require('../controllers/examController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('student'));
router.get('/datesheet/my', c.myDateSheet);
router.get('/my', c.myExams);
router.post('/:id/start', c.start);
router.patch('/:id/answers', c.saveAnswers);
router.post('/:id/submit', c.submit);

module.exports = router;
