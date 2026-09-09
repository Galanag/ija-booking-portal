const router = require('express').Router();
const auth = require('../middleware/auth');
const authorize = require('../middleware/role');
const exportController = require('../controllers/exportController');

// Export endpoints – admin/head_office only
router.get('/bookings', auth, authorize('super_admin', 'head_office', 'branch_manager'), exportController.exportBookings);
router.get('/revenue', auth, authorize('super_admin', 'head_office', 'branch_manager'), exportController.exportRevenue);

module.exports = router;
