const router = require('express').Router();
const upload = require('../config/upload');
const auth = require('../middleware/auth');
const authorize = require('../middleware/role');
const activityController = require('../controllers/activityController');

// Public
router.get('/branch/:branchId', activityController.getByBranch);

// Admin
router.get('/', auth, authorize('super_admin','head_office','branch_manager'), activityController.getAll);
router.post('/', auth, authorize('super_admin','head_office','branch_manager'), upload.array('images', 10), activityController.create);
router.put('/:id', auth, authorize('super_admin','head_office','branch_manager'), upload.array('images', 10), activityController.update);
router.delete('/:id', auth, authorize('super_admin','head_office','branch_manager'), activityController.delete);

module.exports = router;