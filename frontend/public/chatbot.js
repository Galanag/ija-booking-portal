(function() {
  const scriptTag = document.currentScript;
  const websiteId = scriptTag.getAttribute('data-website-id');
  const apiBase = scriptTag.getAttribute('data-api-url') || 'http://localhost:4000/api/chatbot';
  const position = scriptTag.getAttribute('data-position') || 'bottom-right';
  const autoOpen = scriptTag.getAttribute('data-auto-open') === 'true';

  if (!websiteId) {
    console.warn('Chatbot: Missing data-website-id attribute.');
    return;
  }

  // Persistent visitor ID
  let visitorId = localStorage.getItem('ija_visitor_id');
  if (!visitorId) {
    visitorId = 'vis-' + Math.random().toString(36).substring(2, 10);
    localStorage.setItem('ija_visitor_id', visitorId);
  }

  // Persistent conversation ID (for chat history)
  let conversationId = localStorage.getItem('ija_conversation_id') || null;

  const browserInfo = navigator.userAgent;
  let visitorEmail = localStorage.getItem('ija_visitor_email') || '';
  let visitorPhone = localStorage.getItem('ija_visitor_phone') || '';
  let visitorName = localStorage.getItem('ija_visitor_name') || '';

  let chatOpen = localStorage.getItem('ija_chat_open') === 'true';

  // Set initial chat open height for cart
  document.body.style.setProperty('--chat-open-height', '0px');

  // Create floating button
  const btn = document.createElement('button');
  btn.innerHTML = '💬';
  btn.style.cssText = `
    position: fixed; z-index: 9999;
    background: #18783b; color: white; border: none; border-radius: 50%;
    width: 60px; height: 60px; font-size: 24px; cursor: pointer;
    box-shadow: 0 4px 12px rgba(0,0,0,0.2);
    transition: transform 0.2s ease;
  `;
  if (position === 'bottom-left') {
    btn.style.bottom = '20px'; btn.style.left = '20px';
  } else if (position === 'top-right') {
    btn.style.top = '20px'; btn.style.right = '20px';
  } else {
    btn.style.bottom = '20px'; btn.style.right = '20px';
  }
  btn.addEventListener('mouseover', () => btn.style.transform = 'scale(1.05)');
  btn.addEventListener('mouseout', () => btn.style.transform = 'scale(1)');
  document.body.appendChild(btn);

  // Chat window
  const chatWindow = document.createElement('div');
  chatWindow.style.cssText = `
    position: fixed; z-index: 9999;
    width: 370px; max-height: 580px; background: white; border-radius: 16px;
    box-shadow: 0 10px 40px rgba(0,0,0,0.2); display: none; flex-direction: column;
    overflow: hidden; font-family: 'Inter', sans-serif;
  `;
  if (position === 'bottom-left') {
    chatWindow.style.bottom = '90px'; chatWindow.style.left = '20px';
  } else if (position === 'top-right') {
    chatWindow.style.top = '90px'; chatWindow.style.right = '20px';
  } else {
    chatWindow.style.bottom = '90px'; chatWindow.style.right = '20px';
  }

  chatWindow.innerHTML = `
    <div id="chat-header" style="background: #18783b; color: white; padding: 16px; font-weight: 600; display: flex; align-items: center; gap: 10px;">
      <span id="chat-avatar" style="font-size: 24px;">💬</span>
      <div style="flex:1">
        <div id="chat-bot-name">IJA Assistant</div>
        <div style="font-size: 11px; opacity: 0.8;">Online</div>
      </div>
      <button id="chat-profile" style="background: none; border: none; color: white; font-size: 16px; cursor: pointer;" title="Edit Profile">👤</button>
      <button id="chat-faq" style="background: none; border: none; color: white; font-size: 16px; cursor: pointer;" title="FAQs">❓</button>
      <button id="chat-close" style="background: none; border: none; color: white; font-size: 18px; cursor: pointer;">✕</button>
    </div>
    <div id="faq-panel" style="display: none; background: #f9fafb; border-bottom: 1px solid #eee; max-height: 200px; overflow-y: auto;">
      <div id="faq-list" style="padding: 10px;"></div>
    </div>
    <div id="chat-messages" style="flex:1; padding: 16px; overflow-y: auto; background: #f9fafb;"></div>
    <div id="chat-lead" style="padding: 8px 12px; border-top: 1px solid #eee; font-size: 12px; display: none;">
      <input id="lead-name" placeholder="Your name" style="width: 100%; padding: 6px; margin-bottom: 4px; border: 1px solid #ccc; border-radius: 4px;" />
      <input id="lead-email" placeholder="Email (optional)" style="width: 100%; padding: 6px; margin-bottom: 4px; border: 1px solid #ccc; border-radius: 4px;" />
      <input id="lead-phone" placeholder="Phone (optional)" style="width: 100%; padding: 6px; border: 1px solid #ccc; border-radius: 4px;" />
      <button id="lead-save" style="margin-top: 6px; background: #18783b; color: white; border: none; padding: 6px 12px; border-radius: 4px; cursor: pointer;">Save</button>
    </div>
    <!-- Quick actions above input -->
    <div id="quick-actions" style="padding: 8px 12px; display: flex; gap: 8px; border-top: 1px solid #eee;">
      <button id="btn-contact" style="flex:1; background:#f0f0f0; border:none; padding:8px; border-radius:8px; cursor:pointer; font-size:12px;">📞 Get Contact</button>
      <button id="btn-call" style="flex:1; background:#f0f0f0; border:none; padding:8px; border-radius:8px; cursor:pointer; font-size:12px;">📱 Let Us Call You</button>
      <button id="btn-human" style="flex:1; background:#fef3c7; border:none; padding:8px; border-radius:8px; cursor:pointer; font-size:12px;">🧑‍💼 Talk to Agent</button>
    </div>
    <div id="chat-input-area" style="display: flex; padding: 12px; border-top: 1px solid #eee;">
      <input id="chat-input" placeholder="Type your message..." style="flex:1; border: 1px solid #ccc; border-radius: 20px; padding: 10px 14px; font-size: 14px;" />
      <button id="chat-send" style="margin-left: 8px; background: #18783b; color: white; border: none; border-radius: 50%; width: 40px; height: 40px; cursor: pointer; font-size: 16px;">➤</button>
    </div>
  `;
  document.body.appendChild(chatWindow);

  const messagesDiv = chatWindow.querySelector('#chat-messages');
  const input = chatWindow.querySelector('#chat-input');
  const sendBtn = chatWindow.querySelector('#chat-send');
  const closeBtn = chatWindow.querySelector('#chat-close');
  const profileBtn = chatWindow.querySelector('#chat-profile');
  const faqBtn = chatWindow.querySelector('#chat-faq');
  const faqPanel = chatWindow.querySelector('#faq-panel');
  const faqListDiv = chatWindow.querySelector('#faq-list');
  const header = chatWindow.querySelector('#chat-header');
  const botNameSpan = chatWindow.querySelector('#chat-bot-name');
  const avatarSpan = chatWindow.querySelector('#chat-avatar');
  const leadDiv = chatWindow.querySelector('#chat-lead');
  const leadName = chatWindow.querySelector('#lead-name');
  const leadEmail = chatWindow.querySelector('#lead-email');
  const leadPhone = chatWindow.querySelector('#lead-phone');
  const leadSave = chatWindow.querySelector('#lead-save');
  const btnContact = chatWindow.querySelector('#btn-contact');
  const btnCall = chatWindow.querySelector('#btn-call');
  const btnHuman = chatWindow.querySelector('#btn-human');

  leadName.value = visitorName;
  leadEmail.value = visitorEmail;
  leadPhone.value = visitorPhone;

  if (!visitorName || !visitorEmail || !visitorPhone) {
    leadDiv.style.display = 'block';
  }

  async function loadConfig() {
    try {
      const res = await fetch(`${apiBase}/website/${websiteId}/config`);
      if (res.ok) {
        const cfg = await res.json();
        if (cfg.bot_name) botNameSpan.textContent = cfg.bot_name;
        if (cfg.bot_avatar) avatarSpan.textContent = cfg.bot_avatar;
        if (cfg.theme_color) {
          header.style.background = cfg.theme_color;
          sendBtn.style.background = cfg.theme_color;
          btn.style.background = cfg.theme_color;
        }
        if (cfg.quick_replies && cfg.quick_replies.length > 0) {
          cfg.quick_replies.forEach(q => {
            const item = document.createElement('button');
            item.textContent = q;
            item.style.cssText = 'display: block; width: 100%; text-align: left; padding: 10px; background: white; border: none; border-bottom: 1px solid #eee; cursor: pointer; font-size: 13px;';
            item.addEventListener('click', () => {
              faqPanel.style.display = 'none';
              input.value = q;
              sendMessage();
            });
            faqListDiv.appendChild(item);
          });
        }
      }
    } catch (e) { /* ignore */ }
  }

  function addMessage(sender, text, id) {
    const bubble = document.createElement('div');
    if (id) bubble.id = id;
    bubble.style.cssText = `
      max-width: 80%; padding: 10px 14px; border-radius: 16px; margin: 8px 0;
      font-size: 14px; line-height: 1.4; white-space: pre-wrap;
      ${sender === 'visitor' 
        ? 'margin-left: auto; background: #18783b; color: white; border-bottom-right-radius: 4px;'
        : sender === 'agent'
        ? 'background: #fef3c7; color: #333; border-bottom-left-radius: 4px;'
        : 'background: #e2e8f0; color: #333; border-bottom-left-radius: 4px;'}
    `;
    bubble.textContent = text;
    messagesDiv.appendChild(bubble);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;

    // Feedback loop: add thumbs up/down on bot replies (exclude the auto greeting)
    if (sender === 'bot' && conversationId) {
      const ratingRow = document.createElement('div');
      ratingRow.style.cssText = 'display: flex; gap: 6px; margin-top: 4px; font-size: 12px; color: #999;';
      const up = document.createElement('button');
      up.textContent = '👍';
      up.title = 'Helpful';
      up.style.cssText = 'border: none; background: none; cursor: pointer; padding: 2px 6px;';
      const down = document.createElement('button');
      down.textContent = '👎';
      down.title = 'Not helpful';
      down.style.cssText = 'border: none; background: none; cursor: pointer; padding: 2px 6px;';
      up.addEventListener('click', () => rateMessage(bubble.id, 'up', up, down));
      down.addEventListener('click', () => rateMessage(bubble.id, 'down', up, down));
      ratingRow.appendChild(up);
      ratingRow.appendChild(down);
      messagesDiv.appendChild(ratingRow);
    }
    messagesDiv.scrollTop = messagesDiv.scrollHeight;

    if (sender === 'agent' && Notification.permission === 'granted') {
      new Notification('New reply', { body: text });
    } else if (sender === 'agent' && Notification.permission !== 'denied') {
      Notification.requestPermission();
    }
  }

  async function rateMessage(msgId, rating, upBtn, downBtn) {
    if (!msgId) return;
    try {
      await fetch(`${apiBase}/messages/${msgId}/rate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitor_id: visitorId, rating })
      }).catch(() => {});
      upBtn.style.opacity = rating === 'up' ? '1' : '0.3';
      downBtn.style.opacity = rating === 'down' ? '1' : '0.3';
      upBtn.disabled = true;
      downBtn.disabled = true;
    } catch (e) { /* ignore */ }
  }

  function showTyping() { const t=document.createElement('div'); t.id='typing'; t.textContent='...'; t.style.cssText='padding:10px 14px;background:#e2e8f0;border-radius:16px;width:fit-content;color:#666;font-size:14px;'; messagesDiv.appendChild(t); messagesDiv.scrollTop=messagesDiv.scrollHeight; }
  function hideTyping() { const t=document.getElementById('typing'); if(t) t.remove(); }

  async function startConversation() {
    try {
      const res = await fetch(`${apiBase}/conversations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          website_id: websiteId,
          visitor_id: visitorId,
          visitor_name: visitorName,
          visitor_email: visitorEmail,
          visitor_phone: visitorPhone,
          browser_info: browserInfo
        })
      });
      if (!res.ok) throw new Error(`Failed to start conversation (status ${res.status})`);
      const data = await res.json();
      conversationId = data.conversation_id;
      visitorId = data.visitor_id;
      localStorage.setItem('ija_conversation_id', conversationId);
      addMessage('bot', data.greeting);
      loadMessages();
    } catch (err) {
      console.error('Chatbot start error:', err);
      addMessage('bot', 'Sorry, chat is unavailable at the moment.');
    }
  }

  async function loadMessages() {
    if (!conversationId) return;
    try {
      const res = await fetch(`${apiBase}/conversations/${conversationId}/messages?visitor_id=${encodeURIComponent(visitorId)}`);
      if (!res.ok) {
        localStorage.removeItem('ija_conversation_id');
        conversationId = null;
        startConversation();
        return;
      }
      const msgs = await res.json();
      if (!Array.isArray(msgs)) return;
      messagesDiv.innerHTML = '';
      msgs.forEach(m => addMessage(m.sender, m.message, m.id));
    } catch (err) {
      console.error('Chatbot load messages error:', err);
    }
  }

  async function sendMessage() {
    const message = input.value.trim();
    if (!message || !conversationId) return;
    addMessage('visitor', message);
    input.value = '';
    showTyping();
    try {
      const res = await fetch(`${apiBase}/conversations/${conversationId}/visitor-message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversation_id: conversationId,
          visitor_id: visitorId,
          message,
          visitor_email: visitorEmail,
          visitor_phone: visitorPhone,
          browser_info: browserInfo
        })
      });
      if (!res.ok) throw new Error('Failed to send');
      const data = await res.json();
      // Ensure typing indicator is visible before the reply lands
      if (document.getElementById('typing')) {
        await new Promise(r => setTimeout(r, 400));
      }
      hideTyping();
      if (data.reply) {
        addMessage('bot', data.reply, data.reply_id);
      } else {
        addMessage('bot', 'I don\'t have an answer for that yet. You can ask about our destinations, activities, or pricing — or tap "Talk to Agent" and we\'ll connect you with a team member.');
      }
    } catch (err) {
      hideTyping();
      console.error('Chatbot send error:', err);
      addMessage('bot', 'Sorry, something went wrong. This may be a network issue — please try again.');
    }
  }

  // Quick action: Human handover
  btnHuman.addEventListener('click', async () => {
    if (!conversationId) return;
    btnHuman.disabled = true;
    btnHuman.textContent = 'Requesting...';
    try {
      const res = await fetch(`${apiBase}/conversations/${conversationId}/human-handover`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversation_id: conversationId, visitor_id: visitorId })
      });
      if (res.ok) {
        addMessage('bot', 'A human agent will assist you shortly. Please keep this chat open.');
      } else {
        const data = await res.json().catch(() => ({}));
        addMessage('bot', data.message || 'Unable to reach an agent right now.');
      }
    } catch (err) {
      addMessage('bot', 'Unable to reach an agent right now.');
    } finally {
      btnHuman.disabled = false;
      btnHuman.textContent = '🧑‍💼 Talk to Agent';
    }
  });

  // Quick action: Get Contact Number
  btnContact.addEventListener('click', () => {
    const phone = '+251 9 92 22 22 55';  // Replace with actual customer service number
    addMessage('bot', `Our customer service number is ${phone}. Feel free to call us anytime!`);
  });

  // Quick action: Let us call you
  btnCall.addEventListener('click', () => {
    leadDiv.style.display = 'block';
    leadPhone.focus();
    addMessage('bot', 'Please enter your phone number below and we will call you shortly.');
  });

  leadSave.addEventListener('click', () => {
    visitorName = leadName.value.trim();
    visitorEmail = leadEmail.value.trim();
    visitorPhone = leadPhone.value.trim();
    localStorage.setItem('ija_visitor_name', visitorName);
    localStorage.setItem('ija_visitor_email', visitorEmail);
    localStorage.setItem('ija_visitor_phone', visitorPhone);
    leadDiv.style.display = 'none';
    if (conversationId) {
      fetch(`${apiBase}/conversations/${conversationId}/visitor-message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversation_id: conversationId,
          visitor_id: visitorId,
          message: `[Contact info] Name: ${visitorName}, Email: ${visitorEmail}, Phone: ${visitorPhone}`,
          visitor_email: visitorEmail,
          visitor_phone: visitorPhone,
          browser_info: browserInfo
        })
      }).catch(console.error);
    }
    alert('Profile updated');
  });

  profileBtn.addEventListener('click', () => {
    leadDiv.style.display = leadDiv.style.display === 'none' ? 'block' : 'none';
  });

  faqBtn.addEventListener('click', () => {
    faqPanel.style.display = faqPanel.style.display === 'none' ? 'block' : 'none';
  });

  btn.addEventListener('click', () => {
    chatOpen = !chatOpen;
    localStorage.setItem('ija_chat_open', chatOpen);
    chatWindow.style.display = chatOpen ? 'flex' : 'none';
    document.body.style.setProperty('--chat-open-height', chatOpen ? '580px' : '0px');
    if (chatOpen) {
      if (conversationId) {
        loadMessages();
      } else {
        startConversation();
      }
    }
  });
  closeBtn.addEventListener('click', () => {
    chatWindow.style.display = 'none';
    chatOpen = false;
    localStorage.setItem('ija_chat_open', false);
    document.body.style.setProperty('--chat-open-height', '0px');
  });
  sendBtn.addEventListener('click', sendMessage);
  input.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendMessage(); });

  if (autoOpen || chatOpen) {
    setTimeout(() => btn.click(), 500);
  }

  if (conversationId) {
    loadMessages();
  }

  loadConfig();
})();