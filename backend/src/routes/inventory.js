const router = require('express').Router();
const auth = require('../middleware/auth');
const authorize = require('../middleware/role');
const inventoryController = require('../controllers/inventoryController');

// All inventory endpoints require admin/head_office
router.get('/', auth, authorize('super_admin', 'head_office', 'branch_manager'), inventoryController.getInventory);
router.put('/:id', auth, authorize('super_admin', 'head_office', 'branch_manager'), inventoryController.updateInventoryItem);
router.delete('/:id', auth, authorize('super_admin', 'head_office', 'branch_manager'), inventoryController.deleteInventoryItem);

module.exports = router;
