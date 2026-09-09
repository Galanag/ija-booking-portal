import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';
import AdminLayout from '../../components/AdminLayout';
import { useCurrency } from '../../lib/currency';

export default function AdminEntranceOrders() {
  const router = useRouter();
  const [bookings, setBookings] = useState([]);
  const [branches, setBranches] = useState([]);
  const [entranceFees, setEntranceFees] = useState({});
  const [loading, setLoading] = useState(true);
  const { formatPrice } = useCurrency();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { router.push('/admin/login'); return; }
    fetchData(token);
    api.get('/rooms/branches').then(res => {
      setBranches(res.data);
      const fees = {};
      res.data.forEach(b => fees[b.id] = b.entrance_fee || '');
      setEntranceFees(fees);
    });
  }, []);

  const fetchData = async (token) => {
    try {
      const res = await api.get('/admin/bookings', {
        headers: { Authorization: `Bearer ${token}` },
        params: { entrance_only: '1' }
      });
      setBookings(res.data);
    } catch (err) {
      if (err.response?.status === 401) { localStorage.clear(); router.push('/admin/login'); }
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateEntranceFee = async (branchId) => {
    const token = localStorage.getItem('token');
    const branch = branches.find(b => b.id === branchId);
    if (!branch) return;
    try {
      await api.put(`/admin/branches/${branchId}`, {
        ...branch,
        entrance_fee: entranceFees[branchId],
      }, { headers: { Authorization: `Bearer ${token}` } });
      alert('Entrance fee updated');
    } catch (err) {
      alert('Failed to update');
    }
  };

  const handleView = (orderId) => {
    router.push(`/admin/bookings?order_id=${orderId}`);
  };

  if (loading) return <div className="p-6">Loading...</div>;

  return (
    <AdminLayout>
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Entrance‑Only Orders</h1>

      {/* Entrance Fee Management */}
      <div className="bg-white p-4 rounded-xl shadow mb-6">
        <h2 className="text-lg font-semibold mb-3">Entrance Fee Management</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {branches.map(branch => (
            <div key={branch.id} className="flex items-center gap-2">
              <span className="flex-1 font-medium">{branch.name}</span>
              <input
                type="number"
                value={entranceFees[branch.id] || ''}
                onChange={(e) => setEntranceFees({ ...entranceFees, [branch.id]: e.target.value })}
                className="border rounded p-1 w-24 text-sm"
                placeholder="Fee"
              />
              <button onClick={() => handleUpdateEntranceFee(branch.id)} className="bg-brand-primary text-white px-3 py-1 rounded text-sm">Save</button>
            </div>
          ))}
        </div>
      </div>

      {/* Bookings table same as before */}
      <div className="bg-white rounded-xl shadow overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Order ID</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Customer</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Activities</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Total</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {bookings.map((b) => (
              <tr key={b.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{b.order_id}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{b.customer_name}<br/>{b.customer_email}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{b.type_name || 'Entrance Only'}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{formatPrice(b.total_amount)}</td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${b.status === 'confirmed' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>{b.status}</span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                  <button onClick={() => handleView(b.order_id)} className="text-blue-600 hover:text-blue-900">View</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminLayout>
  );
}