const router = require('express').Router();
const auth = require('../middleware/auth');
const cartController = require('../controllers/cartController');
const { addToCartValidator } = require('../middleware/validators');

// All cart endpoints require authentication (guests use localStorage)
router.get('/', auth, cartController.getCart);
router.post('/', auth, addToCartValidator, cartController.addToCart);
router.post('/merge', auth, cartController.mergeCart);
router.put('/:itemId', auth, cartController.updateCartItem);
router.delete('/:itemId', auth, cartController.removeFromCart);
router.delete('/', auth, cartController.clearCart);

module.exports = router;
