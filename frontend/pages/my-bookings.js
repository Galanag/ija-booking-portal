import { useState } from 'react';
import Head from 'next/head';
import api from '../lib/api';

export default function MyBookings() {
  const [email, setEmail] = useState('');
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);

  const handleLookup = async (e) => {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/bookings/lookup', { params: { email } });
      setBookings(res.data);
      setSearched(true);
    } catch (err) {
      setError('No bookings found or an error occurred.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Head>
        <title>My Bookings – IJA Resorts</title>
        <meta name="description" content="Look up your IJA Resort bookings by email." />
      </Head>

      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-3xl font-bold text-blue-900 mb-6">My Bookings</h1>

          <form onSubmit={handleLookup} className="bg-white rounded-xl shadow-md p-6 mb-8 flex gap-4">
            <input
              type="email"
              placeholder="Enter your booking email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="flex-1 border border-gray-300 rounded-lg p-2"
              required
            />
            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Searching...' : 'Lookup'}
            </button>
          </form>

          {error && <p className="text-red-500 mb-4">{error}</p>}

          {searched && bookings.length === 0 && !error && (
            <p className="text-gray-600">No bookings found for this email.</p>
          )}

          {bookings.length > 0 && (
            <div className="space-y-4">
              {bookings.map((b) => (
                <div key={b.id} className="bg-white rounded-xl shadow-md p-6">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-lg font-semibold text-blue-900">{b.branch_name} – {b.type_name}</p>
                      <p className="text-gray-600">Order ID: {b.order_id}</p>
                      <p className="text-gray-600">Check-in: {new Date(b.check_in).toLocaleDateString()} | Check-out: {new Date(b.check_out).toLocaleDateString()}</p>
                      <p className="text-gray-600">Status: <span className="font-medium">{b.status}</span></p>
                      <p className="text-gray-600">Total: ${b.total_amount}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-gray-500">PIN: <strong>{b.cancellation_pin}</strong></p>
                      {b.status === 'pending' && (
                        <button className="mt-2 text-red-600 hover:underline text-sm" onClick={() => alert('Cancel logic to be added')}>
                          Cancel Booking
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}