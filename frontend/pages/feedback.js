import { useState } from 'react';
import Head from 'next/head';
import api from '../lib/api';

export default function FeedbackPage() {
  const [form, setForm] = useState({ orderId: '', name: '', email: '', rating: 0, comment: '' });
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/feedback', {
        booking_order_id: form.orderId,
        customer_name: form.name,
        customer_email: form.email,
        rating: form.rating,
        comment: form.comment
      });
      setSubmitted(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Error submitting feedback');
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white p-8 rounded-xl shadow-md text-center max-w-md">
          <h2 className="text-2xl font-bold text-green-600 mb-4">Thank You!</h2>
          <p>Your feedback has been submitted.</p>
          <button onClick={() => { setSubmitted(false); setForm({ orderId: '', name: '', email: '', rating: 0, comment: '' }); }} className="mt-4 bg-blue-900 text-white px-4 py-2 rounded">
            Submit another
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>Feedback – IJA Resorts</title>
        <meta name="description" content="Share your experience at IJA Resorts." />
      </Head>

      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-xl mx-auto bg-white rounded-xl shadow-md p-6">
          <h1 className="text-3xl font-bold text-blue-900 mb-6">Share Your Feedback</h1>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Booking Order ID</label>
              <input type="text" value={form.orderId} onChange={e => setForm({...form, orderId: e.target.value})} className="w-full border rounded-lg p-2" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Full Name</label>
              <input type="text" value={form.name} onChange={e => setForm({...form, name: e.target.value})} className="w-full border rounded-lg p-2" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Email</label>
              <input type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} className="w-full border rounded-lg p-2" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Rating</label>
              <div className="flex gap-2">
                {[1,2,3,4,5].map(star => (
                  <button key={star} type="button" onClick={() => setForm({...form, rating: star})} className={`text-2xl ${form.rating >= star ? 'text-yellow-400' : 'text-gray-300'}`}>
                    ★
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Comment</label>
              <textarea value={form.comment} onChange={e => setForm({...form, comment: e.target.value})} className="w-full border rounded-lg p-2" rows="4"></textarea>
            </div>
            {error && <p className="text-red-500">{error}</p>}
            <button type="submit" className="w-full bg-blue-900 text-white py-2 rounded-lg hover:bg-blue-800">Submit Feedback</button>
          </form>
        </div>
      </div>
    </>
  );
}