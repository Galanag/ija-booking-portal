import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import api from '../../lib/api';
import AdminLayout from '../../components/AdminLayout';

export default function AdminDashboard() {
  const router = useRouter();
  const [stats, setStats] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');
    if (!token || !storedUser) {
      router.push('/admin/login');
      return;
    }
    const parsedUser = JSON.parse(storedUser);
    setUser(parsedUser);

    api.get('/admin/dashboard')
      .then(res => setStats(res.data))
      .catch(err => {
        if (err.response?.status === 401 || err.response?.status === 403) {
          localStorage.clear();
          router.push('/admin/login');
        } else {
          setError('Failed to load dashboard');
        }
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <AdminLayout>
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-200 rounded w-1/3" />
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[1,2,3,4].map(i => <div key={i} className="h-28 bg-gray-200 rounded-xl" />)}
          </div>
        </div>
      </AdminLayout>
    );
  }

  if (error) {
    return <AdminLayout><p className="text-red-500">{error}</p></AdminLayout>;
  }

  const currency = (n) => `ETB ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const maxMonthly = stats?.monthlyRevenue?.length ? Math.max(...stats.monthlyRevenue.map(m => m.total), 1) : 1;
  const statusColors = { pending: 'bg-yellow-500', confirmed: 'bg-blue-500', checked_in: 'bg-green-500', completed: 'bg-gray-500', cancelled: 'bg-red-500' };

  return (
    <AdminLayout>
      <Head><title>Dashboard – IJA Admin</title></Head>
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Dashboard</h1>
      {user && <p className="mb-4 text-gray-600">Welcome, {user.name} ({user.role})</p>}

      {stats && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <div className="bg-white p-6 rounded-xl shadow hover:shadow-lg transition cursor-pointer" onClick={() => router.push('/admin/bookings?status=all')}>
              <h3 className="text-sm font-medium text-gray-500">Total Bookings</h3>
              <p className="text-3xl font-bold text-blue-900">{stats.totalBookings}</p>
              <p className="text-xs text-blue-600 mt-1">View all →</p>
            </div>
            <div className="bg-white p-6 rounded-xl shadow hover:shadow-lg transition cursor-pointer" onClick={() => router.push('/admin/bookings?status=pending')}>
              <h3 className="text-sm font-medium text-gray-500">Pending</h3>
              <p className="text-3xl font-bold text-orange-600">{stats.pendingCount}</p>
              <p className="text-xs text-blue-600 mt-1">Review →</p>
            </div>
            <div className="bg-white p-6 rounded-xl shadow">
              <h3 className="text-sm font-medium text-gray-500">Total Revenue</h3>
              <p className="text-3xl font-bold text-green-700">{currency(stats.totalRevenue)}</p>
              <p className="text-xs text-gray-400 mt-1">Paid bookings</p>
            </div>
            <div className="bg-white p-6 rounded-xl shadow">
              <h3 className="text-sm font-medium text-gray-500">Occupancy Rate</h3>
              <p className="text-3xl font-bold text-purple-700">{stats.occupancyRate}%</p>
              <p className="text-xs text-gray-400 mt-1">Future availability</p>
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            {/* Monthly Revenue Bar Chart */}
            <div className="bg-white p-6 rounded-xl shadow">
              <h3 className="text-lg font-semibold mb-4">Monthly Revenue (6 months)</h3>
              {stats.monthlyRevenue?.length > 0 ? (
                <div className="space-y-2">
                  {stats.monthlyRevenue.map(m => (
                    <div key={m.month} className="flex items-center gap-2">
                      <span className="text-xs text-gray-500 w-16">{m.month}</span>
                      <div className="flex-1 bg-gray-100 rounded-full h-6 overflow-hidden">
                        <div className="bg-blue-600 h-full rounded-full transition-all" style={{ width: `${Math.max(2, (m.total / maxMonthly) * 100)}%` }} />
                      </div>
                      <span className="text-xs font-medium w-24 text-right">{currency(m.total)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-400 text-sm">No revenue data yet.</p>
              )}
            </div>

            {/* Bookings by Status */}
            <div className="bg-white p-6 rounded-xl shadow">
              <h3 className="text-lg font-semibold mb-4">Bookings by Status</h3>
              <div className="space-y-3">
                {Object.entries(stats.bookingsByStatus || {}).map(([status, count]) => (
                  <div key={status} className="flex items-center gap-2">
                    <span className={`w-3 h-3 rounded-full ${statusColors[status] || 'bg-gray-400'}`} />
                    <span className="text-sm capitalize w-24">{status.replace('_', ' ')}</span>
                    <div className="flex-1 bg-gray-100 rounded-full h-4 overflow-hidden">
                      <div className={`${statusColors[status] || 'bg-gray-400'} h-full rounded-full`} style={{ width: `${stats.totalBookings ? Math.max(2, (count / stats.totalBookings) * 100) : 0}%` }} />
                    </div>
                    <span className="text-sm font-medium w-8 text-right">{count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            {/* Recent Bookings */}
            <div className="bg-white p-6 rounded-xl shadow">
              <h3 className="text-lg font-semibold mb-4">Recent Bookings</h3>
              {stats.recentBookings?.length > 0 ? (
                <div className="space-y-2">
                  {stats.recentBookings.map(b => (
                    <div key={b.id} className="flex justify-between items-center border-b pb-2">
                      <div>
                        <p className="text-sm font-medium">{b.customer_name}</p>
                        <p className="text-xs text-gray-500">{b.order_id}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold">{currency(b.total_amount)}</p>
                        <span className={`text-xs px-2 py-0.5 rounded-full text-white ${statusColors[b.status] || 'bg-gray-400'}`}>
                          {b.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-400 text-sm">No bookings yet.</p>
              )}
            </div>

            {/* Popular Activities */}
            <div className="bg-white p-6 rounded-xl shadow">
              <h3 className="text-lg font-semibold mb-4">Popular Activities</h3>
              {stats.popularActivities?.length > 0 ? (
                <div className="space-y-2">
                  {stats.popularActivities.map(a => (
                    <div key={a.id} className="flex justify-between items-center">
                      <span className="text-sm">{a.name}</span>
                      <span className="text-sm font-semibold bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full">{a.count} bookings</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-400 text-sm">No activity data yet.</p>
              )}
            </div>
          </div>
        </>
      )}
    </AdminLayout>
  );
}