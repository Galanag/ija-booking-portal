const router = require('express').Router();
const bookingController = require('../controllers/bookingController');
const upload = require('../config/upload');   // if not already imported

// Existing routes:
router.post('/', bookingController.createBooking);
router.get('/lookup', bookingController.lookupByEmail);
router.get('/receipt/:orderId', bookingController.getReceipt);
router.post('/:orderId/cancel', bookingController.cancelBooking);

// New route for receipt upload
router.post('/:orderId/receipt', upload.single('receipt'), bookingController.uploadReceipt);

router.get('/lookup-order/:orderId', bookingController.lookupByOrderId);

module.exports = router;