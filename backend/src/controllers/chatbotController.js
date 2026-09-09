const db = require('../config/db');
const axios = require('axios');
const transporter = require('../config/email');
const cache = require('../config/cache');

const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
const OPENAI_API_URL = 'https://openrouter.ai/api/v1/chat/completions'; // OpenRouter compatible endpoint
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent';

function generateVisitorId() {
  return 'vis-' + Math.random().toString(36).substring(2, 10);
}

// Sanitize free-text input to prevent XSS / command injection
function sanitizeText(value, maxLen = 500) {
  if (typeof value !== 'string') return '';
  return value.replace(/[<>]/g, '').slice(0, maxLen).trim();
}

// Friendly fallback used when neither keyword matching nor an AI provider replies
function fallbackReply() {
  const options = [
    "I'm sorry, I don't have an answer for that yet. You can ask about our destinations (Wanchi-Dandi, Langano, Wabe Shabale, Boku), activities, packages, or pricing — or type \"Talk to agent\" and a team member will help you shortly.",
    "Thanks for your message! I can help with resort info, activities, and bookings. If you need help with anything else, I'll connect you with a human agent.",
    "Good question! I don't have that detail handy, but I've noted it. Try asking about booking, rooms, activities, or contact one of our agents."
  ];
  return options[Math.floor(Math.random() * options.length)];
}

// Local keyword matcher (fallback)
function keywordMatch(sourceText, message) {
  if (!sourceText) return null;
  const lines = sourceText.split(/\n+/).filter(Boolean);
  let bestAnswer = null;
  let bestScore = 0;
  const lowerMsg = message.toLowerCase();
  for (const line of lines) {
    const parts = line.split('|').map(s => s.trim());
    if (parts.length >= 2) {
      const question = parts[0].toLowerCase();
      const answer = parts.slice(1).join(' ');
      const keywords = question.split(/\s+/).filter(w => w.length > 2);
      let score = 0;
      keywords.forEach(kw => { if (lowerMsg.includes(kw)) score++; });
      if (score > bestScore) {
        bestScore = score;
        bestAnswer = answer;
      }
    }
  }
  return bestAnswer;
}

async function getAiReply(sourceText, message) {
  // First try local keyword match
  const local = keywordMatch(sourceText, message);
  if (local) return local;

  const systemPrompt = `You are IJA Assistant for IJA Developers. You help guests with information about our resorts: Wanchi-Dandi, Langano, Wabe Shabale, and Boku. Use the following context to answer accurately:\n\n${sourceText || 'No extra context provided.'}`;

  // Try OpenAI (OpenRouter) first
  if (OPENAI_API_KEY) {
    try {
      const response = await axios.post(
        OPENAI_API_URL,
        {
          model: 'openai/gpt-4o-mini',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: message }
          ],
          max_tokens: 200,
        },
        {
          headers: {
            Authorization: `Bearer ${OPENAI_API_KEY}`,
            'Content-Type': 'application/json',
          },
          timeout: 15000,
        }
      );
      return response.data.choices?.[0]?.message?.content?.trim() || fallbackReply();
    } catch (err) {
      console.error('OpenAI error:', err.response?.data || err.message);
    }
  }

  // Fallback: Google Gemini
  if (GEMINI_API_KEY) {
    try {
      const response = await axios.post(
        `${GEMINI_API_URL}?key=${GEMINI_API_KEY}`,
        {
          contents: [
            {
              parts: [
                { text: `${systemPrompt}\n\nUser question: ${message}` }
              ]
            }
          ],
          generationConfig: { maxOutputTokens: 200 }
        },
        { timeout: 15000 }
      );
      return response.data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || fallbackReply();
    } catch (err) {
      console.error('Gemini error:', err.response?.data || err.message);
    }
  }

  return fallbackReply();
}

// Public: start or resume conversation
exports.startConversation = async (req, res) => {
  const { website_id, visitor_name, visitor_email, visitor_phone, visitor_id, browser_info } = req.body;
  if (!website_id) return res.status(400).json({ message: 'website_id is required' });

  const ipAddress = req.headers['x-forwarded-for']?.split(',')[0] || req.connection?.remoteAddress || req.socket?.remoteAddress || null;

  try {
    const [websites] = await db.query('SELECT * FROM chatbot_websites WHERE id = ? AND is_active = 1', [website_id]);
    if (websites.length === 0) return res.status(404).json({ message: 'Website not found' });
    const website = websites[0];

    let conversationId = null;
    let newVisitorId = visitor_id || generateVisitorId();
    if (visitor_id) {
      const [existing] = await db.query(
        'SELECT id FROM chatbot_conversations WHERE visitor_id = ? AND website_id = ? AND status = "open" ORDER BY updated_at DESC LIMIT 1',
        [visitor_id, website_id]
      );
      if (existing.length > 0) conversationId = existing[0].id;
    }

    if (!conversationId) {
      const [result] = await db.query(
        'INSERT INTO chatbot_conversations (website_id, visitor_id, visitor_name, visitor_email, visitor_phone, browser_info, ip_address) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [website_id, newVisitorId, sanitizeText(visitor_name, 100) || null, sanitizeText(visitor_email, 200) || null, sanitizeText(visitor_phone, 50) || null, sanitizeText(browser_info, 500) || null, ipAddress]
      );
      conversationId = result.insertId;
    } else {
      await db.query('UPDATE chatbot_conversations SET ip_address = ? WHERE id = ?', [ipAddress, conversationId]);
    }

    const greeting = website.welcome_message || 'How can I help you?';
    await db.query('INSERT INTO chatbot_messages (conversation_id, sender, message) VALUES (?, ?, ?)', [conversationId, 'bot', greeting]);

    res.status(201).json({
      conversation_id: conversationId,
      visitor_id: newVisitorId,
      greeting,
      bot_name: website.bot_name,
      bot_avatar: website.bot_avatar,
      theme_color: website.theme_color,
      quick_replies: website.quick_replies ? JSON.parse(website.quick_replies) : [],
    });
  } catch (err) {
    console.error('Chatbot start error:', err);
    res.status(500).json({ message: 'Failed to start conversation' });
  }
};

// Public: visitor sends a message
exports.visitorMessage = async (req, res) => {
  const { conversation_id, visitor_id, visitor_email, visitor_phone, browser_info } = req.body;
  const message = sanitizeText(req.body.message, 1000);
  if (!conversation_id || !message || !visitor_id) {
    return res.status(400).json({ message: 'conversation_id, message, and visitor_id are required' });
  }

  try {
    const [conv] = await db.query(
      'SELECT * FROM chatbot_conversations WHERE id = ? AND visitor_id = ?',
      [conversation_id, visitor_id]
    );
    if (conv.length === 0) return res.status(404).json({ message: 'Conversation not found' });

    // Update visitor info
    if (visitor_email || visitor_phone || browser_info) {
      await db.query('UPDATE chatbot_conversations SET visitor_email = COALESCE(?, visitor_email), visitor_phone = COALESCE(?, visitor_phone), browser_info = COALESCE(?, browser_info) WHERE id = ?',
        [visitor_email, visitor_phone, browser_info, conversation_id]);
    }

    // Save visitor message
    await db.query('INSERT INTO chatbot_messages (conversation_id, sender, message) VALUES (?, ?, ?)', [conversation_id, 'visitor', message]);

    // Get website AI context
    const [website] = await db.query('SELECT ai_enabled, ai_source FROM chatbot_websites WHERE id = ?', [conv[0].website_id]);
    let reply = null;
    let replyId = null;
    if (website.length > 0 && website[0].ai_enabled) {
      reply = await getAiReply(website[0].ai_source, message);
      if (reply) {
        const [ins] = await db.query('INSERT INTO chatbot_messages (conversation_id, sender, message) VALUES (?, ?, ?)', [conversation_id, 'bot', reply]);
        replyId = ins.insertId;
      }
    }

    res.json({ reply, reply_id: replyId });
  } catch (err) {
    console.error('Visitor message error:', err);
    res.status(500).json({ message: 'Failed to send message' });
  }
};
// Public: rate a bot message (feedback loop, thumbs up/down)
exports.rateMessage = async (req, res) => {
  const { id } = req.params;
  const { visitor_id, rating } = req.body;
  if (!visitor_id || (rating !== 'up' && rating !== 'down')) {
    return res.status(400).json({ message: 'visitor_id and rating (up/down) are required' });
  }
  try {
    // Ensure the visitor owns this message via its conversation
    const [rows] = await db.query(
      `SELECT m.id FROM chatbot_messages m
       JOIN chatbot_conversations c ON m.conversation_id = c.id
       WHERE m.id = ? AND c.visitor_id = ?`, [id, visitor_id]);
    if (rows.length === 0) return res.status(404).json({ message: 'Message not found' });

    await db.query('UPDATE chatbot_messages SET rating = ? WHERE id = ?', [rating, id]);
    res.json({ message: 'Thanks for your feedback!' });
  } catch (err) {
    console.error('Rate message error:', err);
    res.status(500).json({ message: 'Failed to record rating' });
  }
};

// Public: get messages for a conversation (requires visitor_id to prevent IDOR)
exports.getMessages = async (req, res) => {
  const conversation_id = req.params.id; // route is /conversations/:id/messages
  const { id, visitor_id: visitorIdQuery } = req.query;
  const visitor_id = id || visitorIdQuery;

  // Verify the visitor owns this conversation
  try {
    const [conv] = await db.query(
      'SELECT id FROM chatbot_conversations WHERE id = ? AND visitor_id = ?',
      [conversation_id, visitor_id]
    );
    if (conv.length === 0) return res.status(404).json({ message: 'Conversation not found' });

    const [messages] = await db.query(
      'SELECT * FROM chatbot_messages WHERE conversation_id = ? ORDER BY created_at',
      [conversation_id]
    );
    res.json(messages);
  } catch (err) {
    console.error('Get messages error:', err);
    res.status(500).json({ message: 'Failed to fetch messages' });
  }
};

// Public: request human handover (no auth - visitor provides their IDs)
exports.requestHuman = async (req, res) => {
  const { conversation_id, visitor_id } = req.body;
  if (!conversation_id || !visitor_id) {
    return res.status(400).json({ message: 'conversation_id and visitor_id are required' });
  }

  try {
    const [conv] = await db.query(
      'SELECT * FROM chatbot_conversations WHERE id = ? AND visitor_id = ?',
      [conversation_id, visitor_id]
    );
    if (conv.length === 0) return res.status(404).json({ message: 'Conversation not found' });

    const c = conv[0];
    await db.query("UPDATE chatbot_conversations SET status = 'transferred' WHERE id = ?", [conversation_id]);

    // Notify agents via email
    transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to: process.env.CHATBOT_NOTIFY_EMAIL || 'ijadevelopers1@gmail.com',
      subject: `🔔 Human Handover Request – Conversation #${conversation_id}`,
      html: `<p>A visitor has requested a human agent.</p>
             <p><strong>Visitor:</strong> ${c.visitor_name || 'Anonymous'} (${c.visitor_email || 'no email'})</p>
             <p><strong>Phone:</strong> ${c.visitor_phone || 'N/A'}</p>
             <p><strong>Website ID:</strong> ${c.website_id}</p>`
    }).catch(err => console.error('Handover email failed:', err));

    res.json({ message: 'A human agent will assist you shortly.' });
  } catch (err) {
    console.error('Handover error:', err);
    res.status(500).json({ message: 'Failed to request human assistance' });
  }
};

// Public: get website config (cached 5 min)
exports.getWebsiteConfig = async (req, res) => {
  const { website_id } = req.params;
  const cacheKey = `chatbot_config_${website_id}`;

  const cached = cache.get(cacheKey);
  if (cached) return res.json(cached);

  try {
    const [website] = await db.query('SELECT * FROM chatbot_websites WHERE id = ? AND is_active = 1', [website_id]);
    if (website.length === 0) return res.status(404).json({ message: 'Website not found' });
    const w = website[0];
    const config = {
      bot_name: w.bot_name,
      bot_avatar: w.bot_avatar,
      theme_color: w.theme_color,
      welcome_message: w.welcome_message,
      quick_replies: w.quick_replies ? JSON.parse(w.quick_replies) : [],
    };
    cache.set(cacheKey, config, 300); // 5 min cache
    res.json(config);
  } catch (err) {
    console.error('Get website config error:', err);
    res.status(500).json({ message: 'Failed to fetch config' });
  }
};

// Admin: list conversations with filters
exports.getAllConversations = async (req, res) => {
  const { website_id, status, date_from, date_to, assignee_id, search } = req.query;
  let query = `SELECT c.*, w.website_name, u.full_name AS assignee_name
               FROM chatbot_conversations c
               JOIN chatbot_websites w ON c.website_id = w.id
               LEFT JOIN users u ON c.assigned_user_id = u.id`;
  const conditions = [];
  const params = [];

  if (website_id) { conditions.push('c.website_id = ?'); params.push(website_id); }
  if (status && status !== 'all') { conditions.push('c.status = ?'); params.push(status); }
  if (date_from) { conditions.push('c.created_at >= ?'); params.push(date_from); }
  if (date_to) { conditions.push('c.created_at <= ?'); params.push(date_to + ' 23:59:59'); }
  if (assignee_id) { conditions.push('c.assigned_user_id = ?'); params.push(assignee_id); }
  if (search) { conditions.push('(c.visitor_name LIKE ? OR c.visitor_email LIKE ?)'); params.push(`%${search}%`, `%${search}%`); }

  if (conditions.length) query += ' WHERE ' + conditions.join(' AND ');
  query += ' ORDER BY c.updated_at DESC';

  try {
    const [conversations] = await db.query(query, params);
    res.json(conversations);
  } catch (err) {
    console.error('List conversations error:', err);
    res.status(500).json({ message: 'Failed to list conversations' });
  }
};

// Admin: get messages for a conversation
exports.getConversationMessages = async (req, res) => {
  const { id } = req.params;
  try {
    const [messages] = await db.query('SELECT * FROM chatbot_messages WHERE conversation_id = ? ORDER BY created_at', [id]);
    res.json(messages);
  } catch (err) {
    console.error('Get conversation messages error:', err);
    res.status(500).json({ message: 'Failed to fetch messages' });
  }
};

// Admin: agent sends a manual reply
exports.agentMessage = async (req, res) => {
  const { id } = req.params;
  const { message } = req.body;
  if (!message) return res.status(400).json({ message: 'Message is required' });

  try {
    await db.query('INSERT INTO chatbot_messages (conversation_id, sender, message) VALUES (?, ?, ?)', [id, 'agent', message]);
    await db.query("UPDATE chatbot_conversations SET status = 'open' WHERE id = ?", [id]);

    // Email notification
    const [conv] = await db.query('SELECT visitor_email, visitor_name FROM chatbot_conversations WHERE id = ?', [id]);
    if (conv.length > 0 && conv[0].visitor_email) {
      transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to: conv[0].visitor_email,
        subject: 'New reply from IJA Chatbot',
        html: `<p>Hello ${conv[0].visitor_name || ''},</p><p>You have a new reply:</p><blockquote>${message}</blockquote>`
      }).catch(err => console.error('Email notification failed:', err));
    }

    res.json({ message: 'Reply sent' });
  } catch (err) {
    console.error('Agent message error:', err);
    res.status(500).json({ message: 'Failed to send reply' });
  }
};

// Admin: update conversation status
exports.updateConversationStatus = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  await db.query('UPDATE chatbot_conversations SET status = ? WHERE id = ?', [status, id]);
  res.json({ message: 'Status updated' });
};

// Admin: assign conversation to user
exports.assignConversation = async (req, res) => {
  const { id } = req.params;
  const { user_id } = req.body;
  await db.query('UPDATE chatbot_conversations SET assigned_user_id = ? WHERE id = ?', [user_id, id]);
  res.json({ message: 'Conversation assigned' });
};

// Admin: get all websites
exports.getWebsites = async (req, res) => {
  try {
    const [websites] = await db.query('SELECT * FROM chatbot_websites ORDER BY website_name');
    res.json(websites);
  } catch (err) {
    console.error('Get websites error:', err);
    res.status(500).json({ message: 'Failed to load websites' });
  }
};

// Admin: create website
exports.createWebsite = async (req, res) => {
  const {
    website_name, website_url, description, auto_greeting,
    is_active, bot_name, bot_avatar, theme_color,
    welcome_message, ai_enabled, ai_source, quick_replies
  } = req.body;

  try {
    const [result] = await db.query(
      `INSERT INTO chatbot_websites (
        website_name, website_url, description, auto_greeting,
        is_active, bot_name, bot_avatar, theme_color,
        welcome_message, ai_enabled, ai_source, quick_replies
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        website_name,
        website_url,
        description,
        auto_greeting,
        is_active,
        bot_name,
        bot_avatar,
        theme_color,
        welcome_message,
        ai_enabled,
        ai_source,
        JSON.stringify(quick_replies || [])   // ✅ ensure JSON string
      ]
    );
    const websiteId = result.insertId;
    res.status(201).json({
      website_id: websiteId,
      embed_code: `<script src="${process.env.FRONTEND_URL || 'https://booking.ijadevelopers.com'}/chatbot.js" data-website-id="${websiteId}" data-api-url="${process.env.API_URL || 'https://booking.ijadevelopers.com/api/chatbot'}"></script>`
    });
  } catch (err) {
    console.error('Create website error:', err);
    res.status(500).json({ message: 'Failed to add website' });
  }
};

// Admin: update website
exports.updateWebsite = async (req, res) => {
  const { id } = req.params;
  const fields = [
    'website_name','website_url','description','auto_greeting',
    'is_active','bot_name','bot_avatar','theme_color',
    'welcome_message','ai_enabled','ai_source','quick_replies'
  ];
  let updates = [];
  let values = [];

  fields.forEach(f => {
    if (req.body[f] !== undefined) {
      updates.push(`${f} = ?`);
      if (f === 'quick_replies') {
        values.push(JSON.stringify(req.body[f] || []));
      } else {
        values.push(req.body[f]);
      }
    }
  });

  if (updates.length === 0) return res.status(400).json({ message: 'No fields to update' });
  values.push(id);
  try {
    await db.query(`UPDATE chatbot_websites SET ${updates.join(', ')} WHERE id = ?`, values);
    res.json({ message: 'Website updated' });
  } catch (err) {
    console.error('Update website error:', err);
    res.status(500).json({ message: 'Failed to update website' });
  }
};

// Admin: delete website
exports.deleteWebsite = async (req, res) => {
  const { id } = req.params;
  await db.query('DELETE FROM chatbot_websites WHERE id = ?', [id]);
  res.json({ message: 'Website deleted' });
};

// Admin: get analytics
exports.getAnalytics = async (req, res) => {
  try {
    const [[{ total }]] = await db.query('SELECT COUNT(*) AS total FROM chatbot_conversations');
    const [[{ open }]] = await db.query("SELECT COUNT(*) AS open FROM chatbot_conversations WHERE status = 'open'");
    const [[{ resolved }]] = await db.query("SELECT COUNT(*) AS resolved FROM chatbot_conversations WHERE status = 'resolved'");
    const [[{ rejected }]] = await db.query("SELECT COUNT(*) AS rejected FROM chatbot_conversations WHERE status = 'rejected'");
    const [[{ transferred }]] = await db.query("SELECT COUNT(*) AS transferred FROM chatbot_conversations WHERE status = 'transferred'");
    res.json({ total, open, resolved, rejected, transferred });
  } catch (err) {
    console.error('Analytics error:', err);
    res.status(500).json({ message: 'Failed to fetch analytics' });
  }
};