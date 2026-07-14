import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';
import AdminLayout from '../../components/AdminLayout';
import { useCurrency } from '../../lib/currency';

export default function AdminBookings() {
  const router = useRouter();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters from query params
  const statusFilter = router.query.status || '';
  const [startDate, setStartDate] = useState(router.query.start_date || '');
  const [endDate, setEndDate] = useState(router.query.end_date || '');
  const [searchOrderId, setSearchOrderId] = useState(router.query.order_id || '');

  // View modal
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);
  const { formatPrice } = useCurrency();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/admin/login');
      return;
    }
    fetchBookings(token, statusFilter, startDate, endDate, searchOrderId);
  }, [statusFilter, startDate, endDate, searchOrderId]);

  const fetchBookings = async (token, status, start, end, orderId) => {
    setLoading(true);
    try {
      const params = {};
      if (status && status !== 'all') params.status = status;
      if (start) params.start_date = start;
      if (end) params.end_date = end;
      if (orderId) params.order_id = orderId;

      const res = await api.get('/admin/bookings', {
        headers: { Authorization: `Bearer ${token}` },
        params,
      });
      setBookings(res.data);
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.clear();
        router.push('/admin/login');
      } else setError('Failed to load bookings');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (id, newStatus, paymentStatus) => {
    const token = localStorage.getItem('token');
    try {
      await api.put(`/admin/bookings/${id}`, 
        { status: newStatus, payment_status: paymentStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const updated = bookings.map(b => b.id === id ? { ...b, status: newStatus, payment_status: paymentStatus } : b);
      setBookings(updated);
    } catch (err) {
      alert('Failed to update');
    }
  };

  const handleExport = () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    const params = new URLSearchParams();
    if (statusFilter && statusFilter !== 'all') params.append('status', statusFilter);
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);
    if (searchOrderId) params.append('order_id', searchOrderId);
    window.open(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/bookings/export?${params.toString()}&token=${token}`, '_blank');
  };

  const applyFilters = (e) => {
    e.preventDefault();
    const query = {};
    if (statusFilter) query.status = statusFilter;
    if (startDate) query.start_date = startDate;
    if (endDate) query.end_date = endDate;
    if (searchOrderId) query.order_id = searchOrderId;
    router.push({ pathname: '/admin/bookings', query });
  };

  const handleView = async (orderId) => {
    setViewLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await api.get(`/admin/bookings/view/${orderId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSelectedBooking(res.data);
    } catch (err) {
      alert('Failed to load booking details');
    } finally {
      setViewLoading(false);
    }
  };

  if (loading) return <div className="p-6">Loading...</div>;
  if (error) return <div className="p-6 text-red-500">{error}</div>;

  return (
    <AdminLayout>
      <h1 className="text-3xl font-bold text-gray-800 mb-6">All Bookings</h1>

      {/* Filters */}
      <form onSubmit={applyFilters} className="bg-white p-4 rounded-xl shadow mb-6 flex flex-wrap gap-4 items-end">
        <div>
          <label className="block text-xs font-medium text-gray-500">Status</label>
          <select
            value={statusFilter}
            onChange={(e) => router.push({ pathname: '/admin/bookings', query: { ...router.query, status: e.target.value } })}
            className="border rounded-lg p-2 w-40"
          >
            <option value="all">All</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="cancelled">Cancelled</option>
            <option value="checked_in">Checked In</option>
            <option value="completed">Completed</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500">Start Date</label>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="border rounded-lg p-2" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500">End Date</label>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="border rounded-lg p-2" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500">Booking ID</label>
          <input
            type="text"
            value={searchOrderId}
            onChange={(e) => setSearchOrderId(e.target.value)}
            placeholder="e.g., IJA-2A91CCFD"
            className="border rounded-lg p-2 w-48"
          />
        </div>
        <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">Apply</button>
        <button type="button" onClick={handleExport} className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700">
          Export to Excel
        </button>
      </form>

      {/* Bookings Table */}
      <div className="bg-white rounded-xl shadow overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Order ID</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Customer</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Branch / Room</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Dates</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Note</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {bookings.map((b) => (
              <tr key={b.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{b.order_id}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{b.customer_name}<br/>{b.customer_email}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{b.branch_name} - {b.type_name}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{new Date(b.check_in).toLocaleDateString()} to {new Date(b.check_out).toLocaleDateString()}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{formatPrice(b.total_amount)}</td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full 
                    ${b.status === 'confirmed' ? 'bg-green-100 text-green-800' : 
                      b.status === 'pending' ? 'bg-yellow-100 text-yellow-800' : 
                      'bg-red-100 text-red-800'}`}>
                    {b.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-sm text-gray-500 max-w-xs truncate">{b.notes || '—'}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                  {b.status === 'pending' && (
                    <>
                      <button onClick={() => handleStatusChange(b.id, 'confirmed', 'paid')} className="text-green-600 hover:text-green-900 mr-2">Approve</button>
                      <button onClick={() => handleStatusChange(b.id, 'cancelled', 'rejected')} className="text-red-600 hover:text-red-900">Reject</button>
                    </>
                  )}
                  {b.status === 'confirmed' && (
                    <button onClick={() => handleStatusChange(b.id, 'checked_in', b.payment_status)} className="text-blue-600 hover:text-blue-900">Check-in</button>
                  )}
                  <button onClick={() => handleView(b.order_id)} className="text-blue-600 hover:text-blue-900 ml-2">View</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* View Modal */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-xl shadow-lg p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-800">Booking Details</h2>
              <button onClick={() => setSelectedBooking(null)} className="text-gray-500 hover:text-gray-800 text-2xl">&times;</button>
            </div>
            <div className="space-y-4">
              <div>
                <p className="font-medium">Order ID: {selectedBooking.order_id}</p>
                <p>Status: <span className="font-semibold">{selectedBooking.status}</span></p>
                <p>Payment Status: {selectedBooking.payment_status}</p>
                <p>Payment Method: {selectedBooking.booking_type === 'bank' ? 'Bank Transfer' : 'Online'}</p>
              </div>
              <div className="border-t pt-2">
                <h3 className="font-semibold">Customer</h3>
                <p>{selectedBooking.customer_name}</p>
                <p>{selectedBooking.customer_phone}</p>
                <p>{selectedBooking.customer_email}</p>
              </div>
              <div className="border-t pt-2">
                <h3 className="font-semibold">Accommodation</h3>
                <p>Branch: {selectedBooking.branch_name} ({selectedBooking.branch_location})</p>
                <p>Room Type: {selectedBooking.type_name}</p>
                <p>Price: {formatPrice(selectedBooking.base_price)}/{selectedBooking.billing_type}</p>
                <p>Number of Rooms: {selectedBooking.number_of_rooms}</p>
                {selectedBooking.guest_details && selectedBooking.guest_details.length > 0 && (
                  <div className="mt-1">
                    <p className="font-medium">Guests:</p>
                    <ul className="list-disc list-inside">
                      {selectedBooking.guest_details.map((name, idx) => <li key={idx}>{name}</li>)}
                    </ul>
                  </div>
                )}
              </div>
              {selectedBooking.activities && selectedBooking.activities.length > 0 && (
                <div className="border-t pt-2">
                  <h3 className="font-semibold">Activities</h3>
                  <ul className="space-y-1">
                    {selectedBooking.activities.map(act => (
                      <li key={act.id}>{act.activity_name} x {act.quantity} - {formatPrice(act.price * act.quantity)}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="border-t pt-2">
                <h3 className="font-semibold">Dates</h3>
                <p>Check-in: {selectedBooking.check_in ? new Date(selectedBooking.check_in).toLocaleDateString() : 'N/A'}</p>
                <p>Check-out: {selectedBooking.check_out ? new Date(selectedBooking.check_out).toLocaleDateString() : 'N/A'}</p>
              </div>
              <div className="border-t pt-2">
                <p className="font-bold text-lg">Total: {formatPrice(selectedBooking.total_amount)}</p>
                {selectedBooking.notes && <p className="mt-1 text-gray-600">Notes: {selectedBooking.notes}</p>}
                {selectedBooking.payment && (
                  <p className="text-sm text-gray-500">Transaction Ref: {selectedBooking.payment.tx_ref} | Amount: {formatPrice(selectedBooking.payment.amount)}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}