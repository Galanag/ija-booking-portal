const router = require('express').Router();
const foodController = require('../controllers/foodController');
const auth = require('../middleware/auth');
const authorize = require('../middleware/role');

// Public
router.get('/menu', foodController.getMenu);
router.post('/order', foodController.createOrder);

// Admin
router.get('/categories', auth, authorize('super_admin','head_office','branch_manager'), foodController.getCategories);
router.post('/categories', auth, authorize('super_admin','head_office','branch_manager'), foodController.createCategory);
router.put('/categories/:id', auth, authorize('super_admin','head_office','branch_manager'), foodController.updateCategory);
router.delete('/categories/:id', auth, authorize('super_admin','head_office','branch_manager'), foodController.deleteCategory);

router.get('/items', auth, authorize('super_admin','head_office','branch_manager'), foodController.getItems);
router.post('/items', auth, authorize('super_admin','head_office','branch_manager'), foodController.createItem);
router.put('/items/:id', auth, authorize('super_admin','head_office','branch_manager'), foodController.updateItem);
router.delete('/items/:id', auth, authorize('super_admin','head_office','branch_manager'), foodController.deleteItem);

router.get('/orders', auth, authorize('super_admin','head_office','branch_manager','receptionist'), foodController.getOrders);
router.put('/orders/:id', auth, authorize('super_admin','head_office','branch_manager','receptionist'), foodController.updateOrderStatus);

const upload = require('../config/upload');

router.post('/items', auth, authorize('super_admin','head_office','branch_manager'), upload.single('image'), foodController.createItem);
router.put('/items/:id', auth, authorize('super_admin','head_office','branch_manager'), upload.single('image'), foodController.updateItem);

module.exports = router;