const router = require('express').Router();
const bookingController = require('../controllers/bookingController');
const upload = require('../config/upload');
const auth = require('../middleware/auth');
const optionalAuth = require('../middleware/auth').optionalAuth;
const { createBookingValidator, cancelBookingValidator, lookupEmailValidator } = require('../middleware/validators');

// Existing routes:
// optionalAuth links the booking to the logged-in user when a token is sent,
// while still allowing guest checkout without one.
router.post('/', optionalAuth, createBookingValidator, bookingController.createBooking);
router.get('/lookup', lookupEmailValidator, bookingController.lookupByEmail);

// Authenticated: bookings for the logged-in user (JWT). Guests use /lookup instead.
router.get('/my', auth, bookingController.getMyBookings);

router.get('/receipt/:orderId', bookingController.getReceipt);
router.post('/:orderId/cancel', cancelBookingValidator, bookingController.cancelBooking);

// New route for receipt upload
router.post('/:orderId/receipt', upload.single('receipt'), bookingController.uploadReceipt);

router.get('/lookup-order/:orderId', bookingController.lookupByOrderId);

module.exports = router;
