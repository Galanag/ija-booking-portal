const router = require('express').Router();
const auth = require('../middleware/auth');
const authorize = require('../middleware/role');
const upload = require('../config/upload');
const adminController = require('../controllers/adminController');

// Dashboard
router.get('/dashboard', auth, authorize('super_admin','head_office','branch_manager'), adminController.getDashboard);

// Bookings
router.get('/bookings', auth, authorize('super_admin','head_office','branch_manager','receptionist'), adminController.getAllBookings);
router.put('/bookings/:id', auth, authorize('super_admin','head_office','branch_manager'), adminController.updateBookingStatus);

// Branches
router.get('/branches', auth, authorize('super_admin','head_office','branch_manager'), adminController.getBranches);
router.post('/branches', auth, authorize('super_admin','head_office'), upload.single('image'), adminController.createBranch);
router.put('/branches/:id', auth, authorize('super_admin','head_office'), upload.single('image'), adminController.updateBranch);
router.delete('/branches/:id', auth, authorize('super_admin','head_office'), adminController.deleteBranch);

// Room Types
router.get('/room-types', auth, authorize('super_admin','head_office','branch_manager'), adminController.getRoomTypes);
router.post('/room-types', auth, authorize('super_admin','head_office','branch_manager'), upload.array('images', 10), adminController.createRoomType);
router.put('/room-types/:id', auth, authorize('super_admin','head_office','branch_manager'), upload.array('images', 10), adminController.updateRoomType);
router.delete('/room-types/:id', auth, authorize('super_admin','head_office','branch_manager'), adminController.deleteRoomType);

// Physical Rooms
router.get('/rooms', auth, authorize('super_admin','head_office','branch_manager','room_manager'), adminController.getRooms);
router.post('/rooms', auth, authorize('super_admin','head_office','branch_manager','room_manager'), adminController.createRoom);

// Availability
router.post('/availability', auth, authorize('super_admin','head_office','branch_manager','room_manager'), adminController.setAvailability);

// Users
router.get('/users', auth, authorize('super_admin','head_office'), adminController.getUsers);
router.post('/users', auth, authorize('super_admin','head_office'), adminController.createUser);
router.put('/users/:id', auth, authorize('super_admin','head_office'), adminController.updateUser);
router.delete('/users/:id', auth, authorize('super_admin','head_office'), adminController.deleteUser);

// Settings
router.get('/settings', auth, adminController.getSettings);
router.put('/settings', auth, authorize('super_admin','head_office'), adminController.updateSettings);

router.get('/bookings/export', adminController.exportBookings);

router.put('/rooms/:id', auth, authorize('super_admin','head_office','branch_manager','room_manager'), adminController.updateRoom);

router.get('/bookings/view/:orderId', auth, authorize('super_admin','head_office','branch_manager','receptionist'), adminController.getBookingByOrderId);

module.exports = router;