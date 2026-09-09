const router = require('express').Router();
const auth = require('../middleware/auth');
const authorize = require('../middleware/role');
const chatbotController = require('../controllers/chatbotController');
const { startConversationValidator, visitorMessageValidator } = require('../middleware/validators');

// ---------- Public ----------
router.post('/conversations', startConversationValidator, chatbotController.startConversation);
router.post('/conversations/:id/visitor-message', visitorMessageValidator, chatbotController.visitorMessage);
router.get('/conversations/:id/messages', chatbotController.getMessages);
router.post('/conversations/:id/human-handover', chatbotController.requestHuman);
router.post('/messages/:id/rate', chatbotController.rateMessage);
router.get('/website/:website_id/config', chatbotController.getWebsiteConfig);

// ---------- Admin ----------
router.get('/admin/conversations', auth, chatbotController.getAllConversations);
router.get('/admin/conversations/:id/messages', auth, chatbotController.getConversationMessages);
router.post('/admin/conversations/:id/agent-message', auth, chatbotController.agentMessage);
router.put('/admin/conversations/:id/status', auth, chatbotController.updateConversationStatus);
router.put('/admin/conversations/:id/assign', auth, chatbotController.assignConversation);

router.get('/admin/websites', auth, chatbotController.getWebsites);
router.post('/admin/websites', auth, authorize('super_admin','head_office'), chatbotController.createWebsite);
router.put('/admin/websites/:id', auth, authorize('super_admin','head_office'), chatbotController.updateWebsite);
router.delete('/admin/websites/:id', auth, authorize('super_admin','head_office'), chatbotController.deleteWebsite);

router.get('/admin/analytics', auth, chatbotController.getAnalytics);

module.exports = router;