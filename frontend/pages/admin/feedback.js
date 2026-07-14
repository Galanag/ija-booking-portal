import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';
import AdminLayout from '../../components/AdminLayout';

export default function AdminFeedback() {
  const router = useRouter();
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { router.push('/admin/login'); return; }
    api.get('/feedback', { headers: { Authorization: `Bearer ${token}` } })
      .then(res => setFeedbacks(res.data))
      .catch(err => { if (err.response?.status === 401) { localStorage.clear(); router.push('/admin/login'); } })
      .finally(() => setLoading(false));
  }, []);

  const handleApprove = async (id) => {
    const token = localStorage.getItem('token');
    await api.put(`/feedback/${id}/approve`, {}, { headers: { Authorization: `Bearer ${token}` } });
    setFeedbacks(prev => prev.map(f => f.id === id ? {...f, is_approved: 1} : f));
  };

  const handleDelete = async (id) => {
    const token = localStorage.getItem('token');
    if (confirm('Delete feedback?')) {
      await api.delete(`/feedback/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      setFeedbacks(prev => prev.filter(f => f.id !== id));
    }
  };

  return (
    <AdminLayout>
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Feedback Management</h1>
      {loading ? <p>Loading...</p> : (
        <div className="space-y-4">
          {feedbacks.map(f => (
            <div key={f.id} className="bg-white p-4 rounded-xl shadow">
              <div className="flex justify-between">
                <div>
                  <p className="font-semibold">{f.customer_name} ({f.customer_email})</p>
                  <p className="text-sm text-gray-500">Order: {f.booking_order_id}</p>
                  <div className="text-yellow-500">{'★'.repeat(f.rating)}{'☆'.repeat(5-f.rating)}</div>
                  <p>{f.comment}</p>
                  <p className="text-xs text-gray-400">Status: {f.is_approved ? 'Approved' : 'Pending'}</p>
                </div>
                <div className="flex gap-2">
                  {!f.is_approved && (
                    <button onClick={() => handleApprove(f.id)} className="text-green-600 hover:underline">Approve</button>
                  )}
                  <button onClick={() => handleDelete(f.id)} className="text-red-600 hover:underline">Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}