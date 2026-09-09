import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';
import AdminLayout from '../../components/AdminLayout';

export default function AdminChatbot() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('conversations');
  const [conversations, setConversations] = useState([]);
  const [websites, setWebsites] = useState([]);
  const [users, setUsers] = useState([]);
  const [analytics, setAnalytics] = useState({ total: 0, open: 0, resolved: 0, rejected: 0, transferred: 0 });
  const [filters, setFilters] = useState({ website_id: '', status: '', date_from: '', date_to: '', search: '' });
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [reply, setReply] = useState('');
  const [embedCode, setEmbedCode] = useState('');
  const [websiteForm, setWebsiteForm] = useState({
    website_name: '', website_url: '', description: '', auto_greeting: '',
    is_active: 1, bot_name: 'IJA Assistant', bot_avatar: '💬', theme_color: '#18783b',
    welcome_message: 'Hello! How can I assist you today?', ai_enabled: 1, ai_source: '',
    quick_replies: []
  });
  const [showWebsiteForm, setShowWebsiteForm] = useState(false);
  const [editingWebsite, setEditingWebsite] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { router.push('/admin/login'); return; }
    loadData(token);
  }, [filters]);

  const loadData = async (token) => {
    try {
      const [convRes, webRes, analRes, userRes] = await Promise.all([
        api.get('/chatbot/admin/conversations', { headers: { Authorization: `Bearer ${token}` }, params: filters }),
        api.get('/chatbot/admin/websites', { headers: { Authorization: `Bearer ${token}` } }),
        api.get('/chatbot/admin/analytics', { headers: { Authorization: `Bearer ${token}` } }),
        api.get('/admin/users', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      setConversations(convRes.data);
      setWebsites(webRes.data);
      setAnalytics(analRes.data);
      setUsers(userRes.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
  };

  const openConversation = async (id) => {
    const token = localStorage.getItem('token');
    const res = await api.get(`/chatbot/admin/conversations/${id}/messages`, { headers: { Authorization: `Bearer ${token}` } });
    setSelectedConversation(id);
    setMessages(res.data);
  };

  const sendReply = async () => {
    if (!reply.trim() || !selectedConversation) return;
    const token = localStorage.getItem('token');
    await api.post(`/chatbot/admin/conversations/${selectedConversation}/agent-message`, { message: reply }, { headers: { Authorization: `Bearer ${token}` } });
    setReply('');
    openConversation(selectedConversation);
  };

  const updateStatus = async (id, status) => {
    const token = localStorage.getItem('token');
    await api.put(`/chatbot/admin/conversations/${id}/status`, { status }, { headers: { Authorization: `Bearer ${token}` } });
    loadData(token);
  };

  const assignConversation = async (id, userId) => {
    const token = localStorage.getItem('token');
    await api.put(`/chatbot/admin/conversations/${id}/assign`, { user_id: userId }, { headers: { Authorization: `Bearer ${token}` } });
    loadData(token);
  };

  const handleWebsiteSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    if (editingWebsite) {
      await api.put(`/chatbot/admin/websites/${editingWebsite.id}`, websiteForm, { headers: { Authorization: `Bearer ${token}` } });
    } else {
      const res = await api.post('/chatbot/admin/websites', websiteForm, { headers: { Authorization: `Bearer ${token}` } });
      if (res.data.embed_code) setEmbedCode(res.data.embed_code);
    }
    setShowWebsiteForm(false);
    setEditingWebsite(null);
    loadData(token);
  };

  const handleEditWebsite = (website) => {
    setEditingWebsite(website);
    setWebsiteForm({
      website_name: website.website_name,
      website_url: website.website_url,
      description: website.description,
      auto_greeting: website.auto_greeting,
      is_active: website.is_active,
      bot_name: website.bot_name,
      bot_avatar: website.bot_avatar,
      theme_color: website.theme_color,
      welcome_message: website.welcome_message,
      ai_enabled: website.ai_enabled,
      ai_source: website.ai_source,
      quick_replies: website.quick_replies ? JSON.parse(website.quick_replies) : [],
    });
    setShowWebsiteForm(true);
  };

  const handleDeleteWebsite = async (id) => {
    if (confirm('Delete this website?')) {
      const token = localStorage.getItem('token');
      await api.delete(`/chatbot/admin/websites/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      loadData(token);
    }
  };

  return (
    <AdminLayout>
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Chatbot Management</h1>

      <div className="flex gap-2 mb-6">
        <button onClick={() => setActiveTab('analytics')} className={`px-4 py-2 rounded ${activeTab==='analytics'?'bg-brand-primary text-white':'bg-white'}`}>Analytics</button>
        <button onClick={() => setActiveTab('conversations')} className={`px-4 py-2 rounded ${activeTab==='conversations'?'bg-brand-primary text-white':'bg-white'}`}>Conversations</button>
        <button onClick={() => setActiveTab('websites')} className={`px-4 py-2 rounded ${activeTab==='websites'?'bg-brand-primary text-white':'bg-white'}`}>Websites</button>
      </div>

      {activeTab === 'analytics' && (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div className="bg-white p-4 rounded-xl shadow"><h3>Total</h3><p className="text-3xl font-bold">{analytics.total}</p></div>
          <div className="bg-white p-4 rounded-xl shadow"><h3>Open</h3><p className="text-3xl font-bold text-orange-600">{analytics.open}</p></div>
          <div className="bg-white p-4 rounded-xl shadow"><h3>Resolved</h3><p className="text-3xl font-bold text-green-700">{analytics.resolved}</p></div>
          <div className="bg-white p-4 rounded-xl shadow"><h3>Rejected</h3><p className="text-3xl font-bold text-red-600">{analytics.rejected}</p></div>
          <div className="bg-white p-4 rounded-xl shadow"><h3>Transferred</h3><p className="text-3xl font-bold text-blue-600">{analytics.transferred}</p></div>
        </div>
      )}

      {activeTab === 'conversations' && (
        <>
          <div className="flex flex-wrap gap-4 mb-6 bg-white p-4 rounded-xl shadow">
            <select name="website_id" value={filters.website_id} onChange={handleFilterChange} className="border rounded p-2">
              <option value="">All Websites</option>
              {websites.map(w => <option key={w.id} value={w.id}>{w.website_name}</option>)}
            </select>
            <select name="status" value={filters.status} onChange={handleFilterChange} className="border rounded p-2">
              <option value="">All Statuses</option>
              <option value="open">Open</option>
              <option value="resolved">Resolved</option>
              <option value="rejected">Rejected</option>
              <option value="transferred">Transferred</option>
              <option value="closed">Closed</option>
            </select>
            <input type="date" name="date_from" value={filters.date_from} onChange={handleFilterChange} className="border rounded p-2" />
            <input type="date" name="date_to" value={filters.date_to} onChange={handleFilterChange} className="border rounded p-2" />
            <input type="text" name="search" placeholder="Search visitor" value={filters.search} onChange={handleFilterChange} className="border rounded p-2" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl shadow overflow-y-auto max-h-[600px] p-4 space-y-2">
              {conversations.map(c => (
                <div key={c.id} onClick={() => openConversation(c.id)} className={`p-4 border rounded-lg cursor-pointer hover:bg-gray-50 ${selectedConversation===c.id?'bg-blue-50':''}`}>
                  <div className="flex justify-between">
                    <p className="font-medium">{c.visitor_name || 'Visitor'} <span className="text-xs text-gray-500">({c.visitor_email || 'no email'})</span></p>
                    <span className={`text-xs px-2 py-1 rounded-full ${c.status==='open'?'bg-yellow-100 text-yellow-800':'bg-green-100 text-green-800'}`}>{c.status}</span>
                  </div>
                  <p className="text-sm text-gray-500">{c.website_name}</p>
                  {c.visitor_phone && <p className="text-xs text-gray-500">📞 {c.visitor_phone}</p>}
                  {c.ip_address && <p className="text-xs text-gray-500">🌐 {c.ip_address}</p>}
                  {c.assignee_name && <p className="text-xs text-blue-600">Assigned: {c.assignee_name}</p>}
                </div>
              ))}
            </div>

            <div className="bg-white rounded-xl shadow flex flex-col h-[600px]">
              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {messages.map(m => (
                  <div key={m.id} className={`max-w-[80%] p-2 rounded ${m.sender==='visitor'?'ml-auto bg-blue-900 text-white':m.sender==='agent'?'bg-green-100':'bg-gray-100'}`}>
                    <p className="text-sm">{m.message}</p>
                    <p className="text-xs opacity-75">{m.sender}</p>
                  </div>
                ))}
              </div>
              {selectedConversation && (
                <div className="p-4 border-t">
                  <div className="flex gap-2 mb-2">
                    <select id="assigneeSelect" className="border rounded p-1">
                      <option value="">Assign...</option>
                      {users.map(u => <option key={u.id} value={u.id}>{u.full_name}</option>)}
                    </select>
                    <button onClick={() => assignConversation(selectedConversation, document.getElementById('assigneeSelect').value)} className="bg-blue-900 text-white px-3 py-1 rounded text-sm">Assign</button>
                    <button onClick={() => updateStatus(selectedConversation, 'resolved')} className="bg-green-600 text-white px-3 py-1 rounded text-sm">Resolve</button>
                    <button onClick={() => updateStatus(selectedConversation, 'rejected')} className="bg-red-600 text-white px-3 py-1 rounded text-sm">Reject</button>
                    <button onClick={() => updateStatus(selectedConversation, 'transferred')} className="bg-yellow-600 text-white px-3 py-1 rounded text-sm">Transfer</button>
                  </div>
                  <div className="flex gap-2">
                    <input value={reply} onChange={e=>setReply(e.target.value)} className="flex-1 border rounded p-2" placeholder="Reply..." />
                    <button onClick={sendReply} className="bg-brand-primary text-white px-4 py-2 rounded">Send</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {activeTab === 'websites' && (
        <div>
          <button onClick={() => { setEditingWebsite(null); setShowWebsiteForm(!showWebsiteForm); }} className="mb-4 bg-brand-primary text-white px-4 py-2 rounded">+ Add Website</button>
          {embedCode && (
            <div className="mb-6 p-4 bg-gray-50 rounded-xl border">
              <p className="font-semibold mb-2">Embed Code (copy to your website)</p>
              <textarea readOnly value={embedCode} className="w-full h-20 text-xs" />
            </div>
          )}
          {showWebsiteForm && (
            <form onSubmit={handleWebsiteSubmit} className="bg-white p-6 rounded-xl shadow mb-6 space-y-4">
              <h2 className="text-xl font-semibold">{editingWebsite ? 'Edit' : 'Add'} Website</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input placeholder="Website Name" value={websiteForm.website_name} onChange={e=>setWebsiteForm({...websiteForm, website_name:e.target.value})} className="border rounded p-2" required />
                <input placeholder="Website URL" value={websiteForm.website_url} onChange={e=>setWebsiteForm({...websiteForm, website_url:e.target.value})} className="border rounded p-2" required />
                <input placeholder="Bot Name" value={websiteForm.bot_name} onChange={e=>setWebsiteForm({...websiteForm, bot_name:e.target.value})} className="border rounded p-2" />
                <input placeholder="Bot Avatar (emoji)" value={websiteForm.bot_avatar} onChange={e=>setWebsiteForm({...websiteForm, bot_avatar:e.target.value})} className="border rounded p-2" />
                <input type="color" value={websiteForm.theme_color} onChange={e=>setWebsiteForm({...websiteForm, theme_color:e.target.value})} className="border rounded p-2" />
                <textarea placeholder="Welcome Message" value={websiteForm.welcome_message} onChange={e=>setWebsiteForm({...websiteForm, welcome_message:e.target.value})} className="border rounded p-2" rows={2} />
                <textarea placeholder="AI Source (price lists, room descriptions, activities)" value={websiteForm.ai_source} onChange={e=>setWebsiteForm({...websiteForm, ai_source:e.target.value})} className="border rounded p-2" rows={4} />
                <textarea placeholder="Quick Replies / FAQ (one per line)" value={websiteForm.quick_replies.join('\n')} onChange={e=>setWebsiteForm({...websiteForm, quick_replies: e.target.value.split('\n')})} className="border rounded p-2" rows={3} />
              </div>
              <label className="flex items-center gap-2"><input type="checkbox" checked={websiteForm.ai_enabled} onChange={e=>setWebsiteForm({...websiteForm, ai_enabled:e.target.checked})} /> AI Auto-Reply</label>
              <button type="submit" className="bg-green-600 text-white px-4 py-2 rounded">Save</button>
            </form>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {websites.map(w => (
              <div key={w.id} className="bg-white p-4 rounded-xl shadow flex justify-between items-center">
                <div>
                  <p className="font-semibold">{w.website_name}</p>
                  <p className="text-sm text-gray-500">{w.website_url}</p>
                  <p className="text-sm">Bot: {w.bot_name}</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => handleEditWebsite(w)} className="text-blue-600">Edit</button>
                  <button onClick={() => handleDeleteWebsite(w.id)} className="text-red-600">Delete</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}