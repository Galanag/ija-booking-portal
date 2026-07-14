import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';
import AdminLayout from '../../components/AdminLayout';
import { useCurrency } from '../../lib/currency';

export default function AdminPackageOrders() {
  const router = useRouter();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const { formatPrice } = useCurrency();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { router.push('/admin/login'); return; }
    fetchData(token);
  }, []);

  const fetchData = async (token) => {
    try {
      const res = await api.get('/admin/bookings', {
        headers: { Authorization: `Bearer ${token}` },
        params: { is_package: '1' }
      });
      setBookings(res.data);
    } catch (err) {
      if (err.response?.status === 401) { localStorage.clear(); router.push('/admin/login'); }
    } finally {
      setLoading(false);
    }
  };

  const handleView = async (orderId) => {
    // Reuse the same view modal logic from bookings page – you can copy or import
    // For simplicity, we'll navigate to the bookings page with the order_id filter
    router.push(`/admin/bookings?order_id=${orderId}`);
  };

  if (loading) return <div className="p-6">Loading...</div>;

  return (
    <AdminLayout>
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Package Orders</h1>
      <div className="bg-white rounded-xl shadow overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Order ID</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Customer</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Branch / Room</th>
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
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{b.branch_name} - {b.type_name || 'Package'}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{formatPrice(b.total_amount)}</td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full 
                    ${b.status === 'confirmed' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                    {b.status}
                  </span>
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