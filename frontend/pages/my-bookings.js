import { useState, useEffect } from 'react';
import Head from 'next/head';
import api from '../lib/api';

function BookingCard({ b }) {
  const nights = b.check_in && b.check_out
    ? Math.ceil((new Date(b.check_out) - new Date(b.check_in)) / (1000 * 60 * 60 * 24))
    : 0;

  return (
    <div className="bg-white rounded-xl shadow-md p-6">
      <div className="flex justify-between items-start flex-wrap gap-2">
        <div>
          <p className="text-lg font-semibold text-blue-900">{b.branch_name || 'IJA Resorts'}{b.type_name ? ` – ${b.type_name}` : ''}</p>
          <p className="text-gray-600">Order ID: <span className="font-mono">{b.order_id}</span></p>
          {b.check_in && b.check_out ? (
            <p className="text-gray-600">
              Check-in: {new Date(b.check_in).toLocaleDateString()} | Check-out: {new Date(b.check_out).toLocaleDateString()}
              {nights > 0 && ` (${nights} night${nights > 1 ? 's' : ''})`}
            </p>
          ) : (
            <p className="text-gray-600">Day visit / package booking</p>
          )}
          <p className="text-gray-600">
            Status: <span className="font-medium capitalize">{b.status}</span>
            {b.payment_status && <> | Payment: <span className="font-medium capitalize">{b.payment_status}</span></>}
          </p>
          {b.promo_code && (
            <p className="text-green-700 text-sm">Promo applied: {b.promo_code}</p>
          )}
          <p className="text-gray-800 font-semibold mt-1">Total: ETB {Number(b.total_amount).toFixed(2)}</p>
        </div>
        <div className="text-right">
          <p className="text-sm text-gray-500">PIN: <strong>{b.cancellation_pin}</strong></p>
          {b.status === 'pending' && (
            <a href={`/cancel/${b.order_id}`} className="mt-2 inline-block text-red-600 hover:underline text-sm">
              Cancel Booking
            </a>
          )}
          <a href={`/receipt/${b.order_id}`} className="mt-2 block text-blue-600 hover:underline text-sm">
            View Receipt
          </a>
        </div>
      </div>

      {/* Room details */}
      {b.rooms && b.rooms.length > 0 && (
        <div className="mt-4 border-t pt-3">
          <p className="text-sm font-semibold text-gray-700 mb-1">Rooms</p>
          <ul className="text-sm text-gray-600 space-y-1">
            {b.rooms.map((r, i) => (
              <li key={r.id || i}>
                {r.type_name || 'Room'}{r.guest_name ? ` – Guest: ${r.guest_name}` : ''}
              </li>
            ))}
          </ul>
          {b.guest_details && b.guest_details.length > 0 && (
            <p className="text-xs text-gray-500 mt-1">Guests: {b.guest_details.join(', ')}</p>
          )}
        </div>
      )}

      {/* Activity details */}
      {b.activities && b.activities.length > 0 && (
        <div className="mt-3 border-t pt-3">
          <p className="text-sm font-semibold text-gray-700 mb-1">Activities</p>
          <ul className="text-sm text-gray-600 space-y-1">
            {b.activities.map((a, i) => (
              <li key={a.id || i} className="flex justify-between max-w-xs">
                <span>{a.activity_name || `Activity #${a.activity_id}`} × {a.quantity}</span>
                <span>ETB {Number(a.price * a.quantity).toFixed(2)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Payment info */}
      {b.payment && (
        <div className="mt-3 border-t pt-3 text-sm text-gray-600">
          Payment: <span className="capitalize">{b.payment.status}</span>
          {b.payment.tx_ref && <span className="text-gray-400"> ({b.payment.tx_ref})</span>}
        </div>
      )}
    </div>
  );
}

export default function MyBookings() {
  const [email, setEmail] = useState('');
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  // 1) Try JWT-based fetch first (logged-in users)
  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (!token) {
      setAuthChecked(true);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await api.get('/bookings/my');
        if (!cancelled) {
          setBookings(res.data);
          setIsLoggedIn(true);
          setSearched(true);
        }
      } catch (err) {
        // 401/403 → fall back to the guest email lookup below
        if (!cancelled && err.response && err.response.status !== 401 && err.response.status !== 403) {
          setError('Failed to load your bookings. Please try again later.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setAuthChecked(true);
        }
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // 2) Guest flow: email lookup (exactly as before)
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
        <meta name="description" content="View your IJA Resort bookings." />
      </Head>

      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-3xl font-bold text-blue-900 mb-2">My Bookings</h1>
          {isLoggedIn && (
            <p className="text-gray-500 mb-4">Showing all bookings linked to your account.</p>
          )}

          {/* Guest email lookup – shown when not logged in */}
          {!isLoggedIn && authChecked && (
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
          )}

          {loading && !searched && <p className="text-gray-500 mb-4">Loading your bookings…</p>}
          {error && <p className="text-red-500 mb-4">{error}</p>}

          {searched && bookings.length === 0 && !error && !loading && (
            <p className="text-gray-600">No bookings found.</p>
          )}

          {bookings.length > 0 && (
            <div className="space-y-4">
              {bookings.map((b) => <BookingCard key={b.id} b={b} />)}
            </div>
          )}
        </div>
      </div>
    </>
  );
}