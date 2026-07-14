import { useRouter } from 'next/router';
import { useState } from 'react';
import api from '../../lib/api';
import Link from 'next/link';
import Head from 'next/head';

export default function CancelPage() {
  const router = useRouter();
  const { orderId } = router.query;
  const [pin, setPin] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCancel = async (e) => {
    e.preventDefault();
    if (!pin) return setError('Please enter your cancellation PIN.');
    setLoading(true);
    setError('');
    try {
      const res = await api.post(`/bookings/${orderId}/cancel`, { pin });
      setResult(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Cancellation failed');
    } finally {
      setLoading(false);
    }
  };

  if (result) {
    return (
      <div className="min-h-screen bg-gray-50 p-6 flex items-center justify-center">
        <div className="bg-white p-8 rounded-xl shadow-md max-w-md w-full text-center">
          <h2 className="text-2xl font-bold text-green-600 mb-4">Booking Cancelled</h2>
          <p className="text-gray-700 mb-2">Your booking has been cancelled successfully.</p>
          <p className="text-gray-600">Refund amount: <strong>${result.refund_amount}</strong></p>
          <p className="text-sm text-gray-500">(Penalty: ${result.penalty || 0})</p>
          <Link href="/" className="mt-6 inline-block bg-blue-900 text-white px-6 py-2 rounded-lg hover:bg-blue-800">
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>Cancel Booking – IJA Resorts</title>
        <meta name="description" content="Cancel your IJA Resort booking using your cancellation PIN." />
      </Head>

      <div className="min-h-screen bg-gray-50 p-6 flex items-center justify-center">
        <div className="bg-white p-8 rounded-xl shadow-md max-w-md w-full">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Cancel Booking</h1>
          <p className="text-gray-700 mb-4">Order ID: <strong>{orderId}</strong></p>
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800 mb-4">
            <strong>Cancellation Policy:</strong>
            <ul className="list-disc ml-4 mt-1">
              <li>Cancellation is not allowed within 3 days of check‑in.</li>
              <li>A 25% penalty applies if your booking was already confirmed.</li>
              <li>Otherwise, full refund will be processed.</li>
            </ul>
          </div>
          <form onSubmit={handleCancel} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Cancellation PIN</label>
              <input
                type="text"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="w-full border rounded-lg p-2"
                maxLength="4"
                placeholder="Enter 4‑character PIN"
                required
              />
            </div>
            {error && <p className="text-red-500 text-sm">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-red-600 text-white py-2 rounded-lg hover:bg-red-700 disabled:opacity-50"
            >
              {loading ? 'Processing...' : 'Confirm Cancellation'}
            </button>
          </form>
        </div>
      </div>
    </>
  );
}