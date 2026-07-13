const router = require('express').Router();
const upload = require('../config/upload');
const auth = require('../middleware/auth');
const authorize = require('../middleware/role');
const packageController = require('../controllers/packageController');

// Public: get packages for all branches or a specific branch
router.get('/branch', packageController.getByBranch);
router.get('/branch/:branchId', packageController.getByBranch);  // optional branchId

// Admin
router.get('/', auth, authorize('super_admin','head_office','branch_manager'), packageController.getAll);
router.post('/', auth, authorize('super_admin','head_office','branch_manager'), upload.single('image'), packageController.create);
router.put('/:id', auth, authorize('super_admin','head_office','branch_manager'), upload.single('image'), packageController.update);
router.delete('/:id', auth, authorize('super_admin','head_office','branch_manager'), packageController.delete);

module.exports = router;