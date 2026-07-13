const router = require('express').Router();
const feedbackController = require('../controllers/feedbackController');
const auth = require('../middleware/auth');
const authorize = require('../middleware/role');
router.get('/public', feedbackController.getPublicFeedback);

// Public
router.post('/', feedbackController.submitFeedback);

// Admin
router.get('/', auth, authorize('super_admin','head_office','branch_manager','marketing'), feedbackController.getAllFeedback);
router.put('/:id/approve', auth, authorize('super_admin','head_office','marketing'), feedbackController.approveFeedback);
router.delete('/:id', auth, authorize('super_admin','head_office'), feedbackController.deleteFeedback);

module.exports = router;