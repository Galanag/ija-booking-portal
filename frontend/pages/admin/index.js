import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';
import AdminLayout from '../../components/AdminLayout';

export default function AdminDashboard() {
  const router = useRouter();
  const [stats, setStats] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rateInput, setRateInput] = useState('');

  // Quick search states
  const [quickOrderId, setQuickOrderId] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');
    if (!token || !storedUser) {
      router.push('/admin/login');
      return;
    }
    const parsedUser = JSON.parse(storedUser);
    setUser(parsedUser);

    api.get('/admin/dashboard', { headers: { Authorization: `Bearer ${token}` } })
      .then(res => setStats(res.data))
      .catch(err => {
        if (err.response?.status === 401 || err.response?.status === 403) {
          localStorage.clear();
          router.push('/admin/login');
        }
      })
      .finally(() => setLoading(false));

    api.get('/admin/settings', { headers: { Authorization: `Bearer ${token}` } })
      .then(res => setRateInput(res.data.usd_exchange_rate || 55))
      .catch(() => {});
  }, []);

  const updateRate = async () => {
    const token = localStorage.getItem('token');
    try {
      await api.put('/admin/settings', { usd_exchange_rate: rateInput }, { headers: { Authorization: `Bearer ${token}` } });
      alert('Exchange rate updated');
    } catch (err) {
      alert('Failed to update');
    }
  };

  const handleQuickSearch = (e) => {
    e.preventDefault();
    if (quickOrderId.trim()) {
      router.push(`/admin/bookings?order_id=${quickOrderId.trim()}`);
    }
  };

  if (loading) return <p className="text-center mt-10">Loading...</p>;
  if (!user) return null;

  return (
    <AdminLayout>
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Dashboard</h1>
      <p className="mb-4">Welcome, {user.name} ({user.role})</p>

      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div
            className="bg-white p-6 rounded-xl shadow cursor-pointer hover:shadow-lg transition"
            onClick={() => router.push('/admin/bookings?status=all')}
          >
            <h3 className="text-lg font-medium text-gray-500">Total Bookings</h3>
            <p className="text-4xl font-bold text-blue-900">{stats.totalBookings}</p>
            <p className="text-sm text-blue-600 mt-2">Click to view all</p>
          </div>
          <div
            className="bg-white p-6 rounded-xl shadow cursor-pointer hover:shadow-lg transition"
            onClick={() => router.push('/admin/bookings?status=pending')}
          >
            <h3 className="text-lg font-medium text-gray-500">Pending Approvals</h3>
            <p className="text-4xl font-bold text-orange-600">{stats.pendingCount}</p>
            <p className="text-sm text-blue-600 mt-2">Click to view pending</p>
          </div>
        </div>
      )}

      {/* Quick Booking Lookup */}
      <div className="bg-white p-4 rounded-xl shadow mt-6">
        <h3 className="text-lg font-medium mb-2">Quick Booking Lookup</h3>
        <form onSubmit={handleQuickSearch} className="flex gap-2">
          <input
            type="text"
            value={quickOrderId}
            onChange={(e) => setQuickOrderId(e.target.value)}
            placeholder="Enter Booking ID (e.g., IJA-2A91CCFD)"
            className="border rounded-lg p-2 flex-1"
          />
          <button type="submit" className="bg-brand-primary text-white px-4 py-2 rounded-lg hover:bg-brand-dark transition">
            Search
          </button>
        </form>
      </div>

      {/* Exchange Rate Section (only for super_admin/head_office) */}
      {(user.role === 'super_admin' || user.role === 'head_office') && (
        <div className="bg-white p-6 rounded-xl shadow mt-6">
          <h3 className="text-lg font-medium mb-2">Exchange Rate (ETB to USD)</h3>
          <div className="flex items-center gap-2">
            <input
              type="number"
              value={rateInput}
              onChange={(e) => setRateInput(e.target.value)}
              className="border rounded p-2 w-32"
            />
            <button onClick={updateRate} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">
              Update
            </button>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}