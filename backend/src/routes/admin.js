const router = require('express').Router();
const auth = require('../middleware/auth');
const authorize = require('../middleware/role');
const upload = require('../config/upload');
const adminController = require('../controllers/adminController');
const { auditLog, listAuditLogs } = require('../middleware/audit');

// Dashboard
router.get('/dashboard', auth, authorize('super_admin','head_office','branch_manager'), adminController.getDashboard);

// Bookings
router.get('/bookings', auth, authorize('super_admin','head_office','branch_manager','receptionist'), adminController.getAllBookings);
router.get('/bookings/:id', auth, authorize('super_admin','head_office','branch_manager','receptionist'), adminController.getBookingDetailsAdmin);
router.put('/bookings/:id', auth, authorize('super_admin','head_office','branch_manager'), adminController.updateBookingStatus);

// Branches
router.get('/branches', auth, authorize('super_admin','head_office','branch_manager'), adminController.getBranches);
router.post('/branches', auth, authorize('super_admin','head_office'), upload.single('image'), auditLog('create_branch', 'branch'), adminController.createBranch);
router.put('/branches/:id', auth, authorize('super_admin','head_office'), upload.single('image'), auditLog('update_branch', 'branch'), adminController.updateBranch);
router.delete('/branches/:id', auth, authorize('super_admin','head_office'), auditLog('delete_branch', 'branch'), adminController.deleteBranch);

// Room Types
router.get('/room-types', auth, authorize('super_admin','head_office','branch_manager'), adminController.getRoomTypes);
router.post('/room-types', auth, authorize('super_admin','head_office','branch_manager'), upload.array('images', 10), auditLog('create_room_type', 'room_type'), adminController.createRoomType);
router.put('/room-types/:id', auth, authorize('super_admin','head_office','branch_manager'), upload.array('images', 10), auditLog('update_room_type', 'room_type'), adminController.updateRoomType);
router.delete('/room-types/:id', auth, authorize('super_admin','head_office','branch_manager'), auditLog('delete_room_type', 'room_type'), adminController.deleteRoomType);

// Physical Rooms
router.get('/rooms', auth, authorize('super_admin','head_office','branch_manager','room_manager'), adminController.getRooms);
router.post('/rooms', auth, authorize('super_admin','head_office','branch_manager','room_manager'), auditLog('create_room', 'room'), adminController.createRoom);

// Availability
router.post('/availability', auth, authorize('super_admin','head_office','branch_manager','room_manager'), auditLog('set_availability', 'availability'), adminController.setAvailability);

// Users
router.get('/users', auth, authorize('super_admin','head_office'), adminController.getUsers);
router.post('/users', auth, authorize('super_admin','head_office'), auditLog('create_user', 'user'), adminController.createUser);
router.put('/users/:id', auth, authorize('super_admin','head_office'), auditLog('update_user', 'user'), adminController.updateUser);
router.delete('/users/:id', auth, authorize('super_admin','head_office'), auditLog('delete_user', 'user'), adminController.deleteUser);

// Settings
router.get('/settings', auth, authorize('super_admin','head_office','branch_manager'), adminController.getSettings);
router.put('/settings', auth, authorize('super_admin','head_office'), auditLog('update_settings', 'settings'), adminController.updateSettings);

router.get('/bookings/export', auth, adminController.exportBookings);

router.put('/rooms/:id', auth, authorize('super_admin','head_office','branch_manager','room_manager'), auditLog('update_room', 'room'), adminController.updateRoom);

router.get('/bookings/view/:orderId', auth, authorize('super_admin','head_office','branch_manager','receptionist'), adminController.getBookingByOrderId);

router.get('/room-type-bookings', auth, authorize('super_admin','head_office','branch_manager','room_manager','receptionist'), adminController.getBookingsByRoomType);

// Audit Logs
router.get('/audit-logs', auth, authorize('super_admin','head_office'), listAuditLogs);

module.exports = router;
