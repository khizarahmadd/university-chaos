const router = require('express').Router();
const c = require('../controllers/adminController');
const e = require('../controllers/adminExamController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

// Admin and teacher
const staff = authorize('admin', 'teacher');
router.get('/courses', staff, c.listCourses);
router.get('/exams', staff, e.listExams);
router.post('/exams', staff, e.createExam);
router.put('/exams/:id', staff, e.updateExam);
router.post('/results', staff, e.enterMarks);
router.get('/results/:courseId', staff, e.courseResults);
router.get('/results/:courseId/export', staff, e.exportResults);

// Everything below: admin only
router.use(authorize('admin'));
router.get('/stats', c.stats);

router.get('/challans', c.listChallans);
router.post('/challans', c.createChallan);
router.patch('/challans/:id/reject', c.rejectChallan);

router.get('/students', c.listStudents);
router.patch('/students/:id/defaulter', c.setDefaulter);

router.post('/courses', c.createCourse);
router.put('/courses/:id', c.updateCourse);
router.delete('/courses/:id', c.deleteCourse);

router.get('/window', c.listWindows);
router.patch('/window', c.setWindow);

router.get('/registrations/:courseId', c.courseRegistrations);
router.get('/registrations/:courseId/export', c.exportRegistrations);

router.get('/datesheet/clashes', e.listClashes);
router.patch('/datesheet/publish', e.publishDateSheet);

router.patch('/results/publish', e.publishResults); // must stay above /results/:resultId
router.patch('/results/:resultId', e.correctResult);

module.exports = router;
