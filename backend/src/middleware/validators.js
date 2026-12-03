const { body, param, query, validationResult } = require('express-validator');

// Helper to check validation results
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      message: 'Validation failed',
      errors: errors.array().map(e => ({ field: e.path, message: e.msg })),
    });
  }
  next();
};

// ---------- Auth ----------
exports.loginValidator = [
  body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('password').isString().notEmpty().withMessage('Password is required'),
  validate,
];

// ---------- Bookings ----------
exports.createBookingValidator = [
  body('customer_name').isString().trim().notEmpty().isLength({ max: 150 }).withMessage('Customer name is required (max 150 chars)'),
  body('customer_phone').isString().trim().notEmpty().isLength({ max: 20 }).withMessage('Phone is required'),
  body('customer_email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('check_in').optional({ values: 'falsy' }).isDate().withMessage('Check-in must be a valid date'),
  body('check_out').optional({ values: 'falsy' }).isDate().withMessage('Check-out must be a valid date'),
  body('total_amount').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('Total must be a positive number'),
  validate,
];

exports.cancelBookingValidator = [
  param('orderId').isString().trim().notEmpty().withMessage('Order ID is required'),
  body('pin').isString().trim().notEmpty().isLength({ min: 4, max: 10 }).withMessage('Cancellation PIN is required'),
  validate,
];

exports.lookupEmailValidator = [
  query('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  validate,
];

// ---------- Food ----------
exports.createFoodOrderValidator = [
  body('branch_id').isInt({ min: 1 }).withMessage('Valid branch ID is required'),
  body('customer_name').isString().trim().notEmpty().isLength({ max: 150 }).withMessage('Customer name is required'),
  body('customer_phone').isString().trim().notEmpty().isLength({ max: 20 }).withMessage('Phone is required'),
  body('customer_email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('booking_id').isString().trim().notEmpty().withMessage('Booking ID is required'),
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  validate,
];

// ---------- Feedback ----------
exports.submitFeedbackValidator = [
  body('booking_order_id').isString().trim().notEmpty().withMessage('Booking order ID is required'),
  body('customer_name').isString().trim().notEmpty().isLength({ max: 150 }).withMessage('Customer name is required'),
  body('customer_email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('comment').optional({ values: 'falsy' }).isString().isLength({ max: 2000 }).withMessage('Comment too long'),
  validate,
];

// ---------- Packages ----------
exports.createPackageValidator = [
  body('branch_id').isInt({ min: 1 }).withMessage('Valid branch ID is required'),
  body('name').isString().trim().notEmpty().isLength({ max: 150 }).withMessage('Package name is required'),
  body('base_price_per_person').isFloat({ min: 0 }).withMessage('Base price must be a positive number'),
  body('discount_percent').optional({ values: 'falsy' }).isFloat({ min: 0, max: 100 }).withMessage('Discount must be between 0 and 100'),
  validate,
];

// ---------- Chatbot ----------
exports.startConversationValidator = [
  body('website_id').isInt({ min: 1 }).withMessage('Valid website ID is required'),
  body('visitor_name').optional({ values: 'falsy' }).isString().isLength({ max: 150 }),
  body('visitor_email').optional({ values: 'falsy' }).isEmail().normalizeEmail(),
  validate,
];

exports.visitorMessageValidator = [
  body('conversation_id').isInt({ min: 1 }).withMessage('Valid conversation ID is required'),
  body('message').isString().trim().notEmpty().isLength({ max: 2000 }).withMessage('Message is required'),
  body('visitor_id').isString().trim().notEmpty().withMessage('Visitor ID is required'),
  validate,
];

// ---------- Cart ----------
exports.addToCartValidator = [
  body('product_type').isIn(['room','activity','package','addon','entrance']).withMessage('Invalid product type'),
  body('product_id').isString().trim().notEmpty().isLength({ max: 32 }).withMessage('Product ID is required'),
  body('quantity').optional({ values: 'falsy' }).isInt({ min: 1, max: 20 }).withMessage('Quantity must be between 1 and 20'),
  body('unit_price').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('Unit price must be non-negative'),
  body('product_name').optional({ values: 'falsy' }).isString().isLength({ max: 200 }),
  body('date_from').optional({ values: 'falsy' }).isDate().withMessage('date_from must be a valid date'),
  body('date_to').optional({ values: 'falsy' }).isDate().withMessage('date_to must be a valid date'),
  validate,
];

// ---------- Promo ----------
exports.validatePromoValidator = [
  query('code').isString().trim().notEmpty().isLength({ max: 50 }).withMessage('Promo code is required'),
  query('cartTotal').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('cartTotal must be a non-negative number'),
  validate,
];

// ---------- Admin ----------
exports.createUserValidator = [
  body('full_name').isString().trim().notEmpty().isLength({ max: 100 }).withMessage('Full name is required'),
  body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('password').isString().isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role').isIn(['super_admin','head_office','branch_manager','room_manager','receptionist','marketing']).withMessage('Invalid role'),
  validate,
];

// ---------- Menu (DB-backed) ----------
exports.createMenuValidator = [
  body('name').isString().trim().notEmpty().withMessage('Name is required').isLength({ max: 200 }).withMessage('Name must be at most 200 chars'),
  body('code').optional({ values: 'falsy' }).isString().trim().isLength({ max: 64 }).withMessage('Code must be at most 64 chars'),
  body('branch').isIn(['langano','shabale']).withMessage('Branch must be langano or shabale'),
  body('parent_category').isIn(['Food','Beverage','Other']).withMessage('Invalid parent category'),
  body('category').isString().trim().notEmpty().withMessage('Category is required').isLength({ max: 120 }).withMessage('Category must be at most 120 chars'),
  body('price').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('uom').optional({ values: 'falsy' }).isString().isLength({ max: 32 }).withMessage('UOM must be at most 32 chars'),
  body('description').optional({ values: 'falsy' }).isString().isLength({ max: 5000 }).withMessage('Description too long'),
  body('base_price').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('Base price must be a positive number'),
  body('sort_order').optional({ values: 'falsy' }).isInt({ min: 0 }).withMessage('Sort order must be a non-negative integer'),
  body('is_active').optional().isBoolean().withMessage('is_active must be a boolean'),
  validate,
];

exports.updateMenuValidator = [
  body('name').optional({ values: 'falsy' }).isString().trim().notEmpty().withMessage('Name must not be empty').isLength({ max: 200 }).withMessage('Name must be at most 200 chars'),
  body('code').optional({ values: 'falsy' }).isString().trim().isLength({ max: 64 }).withMessage('Code must be at most 64 chars'),
  body('branch').optional({ values: 'falsy' }).isIn(['langano','shabale']).withMessage('Branch must be langano or shabale'),
  body('parent_category').optional({ values: 'falsy' }).isIn(['Food','Beverage','Other']).withMessage('Invalid parent category'),
  body('category').optional({ values: 'falsy' }).isString().trim().notEmpty().withMessage('Category must not be empty').isLength({ max: 120 }).withMessage('Category must be at most 120 chars'),
  body('price').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('uom').optional({ values: 'falsy' }).isString().isLength({ max: 32 }).withMessage('UOM must be at most 32 chars'),
  body('description').optional({ values: 'falsy' }).isString().isLength({ max: 5000 }).withMessage('Description too long'),
  body('base_price').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('Base price must be a positive number'),
  body('sort_order').optional({ values: 'falsy' }).isInt({ min: 0 }).withMessage('Sort order must be a non-negative integer'),
  body('is_active').optional().isBoolean().withMessage('is_active must be a boolean'),
  validate,
];

exports.bulkMenuValidator = [
  body('ids').isArray({ min: 1 }).withMessage('IDs array is required'),
  body('is_active').isBoolean().withMessage('is_active must be a boolean'),
  validate,
];