import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';
import AdminLayout from '../../components/AdminLayout';
import { useCurrency } from '../../lib/currency';
import { getImageUrl } from '../../lib/utils';

export default function AdminBookings() {
  const router = useRouter();
  const [bookings, setBookings] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters from query params
  const statusFilter = router.query.status || '';
  const [startDate, setStartDate] = useState(router.query.start_date || '');
  const [endDate, setEndDate] = useState(router.query.end_date || '');
  const [searchOrderId, setSearchOrderId] = useState(router.query.order_id || '');

  // Check‑in date filters
  const [checkInStart, setCheckInStart] = useState(router.query.check_in_start || '');
  const [checkInEnd, setCheckInEnd] = useState(router.query.check_in_end || '');

  const [search, setSearch] = useState(router.query.search || '');
  const [productType, setProductType] = useState(router.query.productType || '');
  const [page, setPage] = useState(parseInt(router.query.page) || 1);
  const [limit, setLimit] = useState(parseInt(router.query.limit) || 20);
  const [pagination, setPagination] = useState(null);

  // View modal
  const [selectedBooking, setSelectedBooking] = useState(null);
  const { formatPrice } = useCurrency();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/admin/login');
      return;
    }
    // Fetch branches for the filter dropdown
    api.get('/rooms/branches').then(res => setBranches(res.data)).catch(() => {});
    fetchBookings(token, router.query);
  }, [router.query]);

  const fetchBookings = async (token, query) => {
    setLoading(true);
    try {
      const params = {};
      if (query.status && query.status !== 'all') params.status = query.status;
      if (query.start_date) params.start_date = query.start_date;
      if (query.end_date) params.end_date = query.end_date;
      if (query.order_id) params.order_id = query.order_id;
      if (query.check_in_start) params.check_in_start = query.check_in_start;
      if (query.check_in_end) params.check_in_end = query.check_in_end;
      if (query.branch_id) params.branch_id = query.branch_id;
      if (query.search) params.search = query.search;
      if (query.productType) params.productType = query.productType;
      if (query.page) params.page = query.page;
      if (query.limit) params.limit = query.limit;

      const res = await api.get('/admin/bookings', {
        headers: { Authorization: `Bearer ${token}` },
        params,
      });
      // Support both paginated and legacy array responses
      if (res.data && Array.isArray(res.data.bookings)) {
        setBookings(res.data.bookings);
        setPagination(res.data.pagination);
      } else {
        setBookings(res.data);
        setPagination(null);
      }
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
      const res = await api.put(`/admin/bookings/${id}`,
        { status: newStatus, payment_status: paymentStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      // Backend now returns the updated booking object
      const updatedBooking = res.data && res.data.id ? res.data : null;
      const updated = bookings.map(b => b.id === id ? (updatedBooking || { ...b, status: newStatus, payment_status: paymentStatus }) : b);
      setBookings(updated);
    } catch (err) {
      alert('Failed to update');
    }
  };

  const handleExport = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    const params = new URLSearchParams();
    if (statusFilter && statusFilter !== 'all') params.append('status', statusFilter);
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);
    if (searchOrderId) params.append('order_id', searchOrderId);
    if (search) params.append('search', search);
    if (productType) params.append('productType', productType);
    if (checkInStart) params.append('check_in_start', checkInStart);
    if (checkInEnd) params.append('check_in_end', checkInEnd);
    if (router.query.branch_id) params.append('branch_id', router.query.branch_id);

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/export/bookings?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'bookings.xlsx';
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert('Export failed');
    }
  };

  const applyFilters = (e) => {
    e.preventDefault();
    const query = {};
    if (statusFilter) query.status = statusFilter;
    if (startDate) query.start_date = startDate;
    if (endDate) query.end_date = endDate;
    if (searchOrderId) query.order_id = searchOrderId;
    if (search) query.search = search;
    if (productType) query.productType = productType;
    if (checkInStart) query.check_in_start = checkInStart;
    if (checkInEnd) query.check_in_end = checkInEnd;
    if (router.query.branch_id) query.branch_id = router.query.branch_id;
    query.page = 1;
    query.limit = limit;
    router.push({ pathname: '/admin/bookings', query });
  };

  const goToPage = (newPage) => {
    router.push({ pathname: '/admin/bookings', query: { ...router.query, page: newPage } });
  };

  const setTodayArrivals = () => {
    const today = new Date().toISOString().split('T')[0];
    setCheckInStart(today);
    setCheckInEnd(today);
    setStartDate('');
    setEndDate('');
  };

  const handleView = async (booking) => {
    // Prefer the new ID-based endpoint for full details (rooms, activities, payments)
    try {
      const token = localStorage.getItem('token');
      const res = await api.get(`/admin/bookings/${booking.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSelectedBooking(res.data);
    } catch (err) {
      // Fallback to order-id endpoint
      try {
        const token = localStorage.getItem('token');
        const res = await api.get(`/admin/bookings/view/${booking.order_id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setSelectedBooking(res.data);
      } catch (err2) {
        alert('Failed to load booking details');
      }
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
          <label className="block text-xs font-medium text-gray-500">Branch</label>
          <select
            value={router.query.branch_id || ''}
            onChange={(e) => {
              const query = { ...router.query };
              if (e.target.value) query.branch_id = e.target.value;
              else delete query.branch_id;
              router.push({ pathname: '/admin/bookings', query });
            }}
            className="border rounded-lg p-2 w-40"
          >
            <option value="">All Branches</option>
            {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>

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

        {/* Booking Date Range */}
        <div>
          <label className="block text-xs font-medium text-gray-500">Booking Start</label>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="border rounded-lg p-2" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500">Booking End</label>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="border rounded-lg p-2" />
        </div>

        {/* Check‑in Date Range */}
        <div className="border-l pl-4 ml-2">
          <div className="flex items-center gap-2">
            <div>
              <label className="block text-xs font-medium text-gray-500">Check‑in Start</label>
              <input type="date" value={checkInStart} onChange={(e) => setCheckInStart(e.target.value)} className="border rounded-lg p-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500">Check‑in End</label>
              <input type="date" value={checkInEnd} onChange={(e) => setCheckInEnd(e.target.value)} className="border rounded-lg p-2" />
            </div>
            <button type="button" onClick={setTodayArrivals} className="mt-5 bg-blue-600 text-white px-3 py-1 rounded text-sm hover:bg-blue-700">
              Today's Arrivals
            </button>
          </div>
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
        <div>
          <label className="block text-xs font-medium text-gray-500">Search</label>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name, email, order ID"
            className="border rounded-lg p-2 w-48"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500">Product Type</label>
          <select
            value={productType}
            onChange={(e) => setProductType(e.target.value)}
            className="border rounded-lg p-2 w-36"
          >
            <option value="">All Types</option>
            <option value="room">Room</option>
            <option value="activity">Activity</option>
            <option value="package">Package</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500">Per Page</label>
          <select
            value={limit}
            onChange={(e) => { setLimit(parseInt(e.target.value)); }}
            className="border rounded-lg p-2 w-20"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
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
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Check‑in</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Check‑out</th>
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
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{b.check_in ? new Date(b.check_in).toLocaleDateString() : '—'}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{b.check_out ? new Date(b.check_out).toLocaleDateString() : '—'}</td>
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
                  <button onClick={() => handleView(b)} className="text-blue-600 hover:text-blue-900 ml-2">View</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {pagination && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-sm text-gray-600">
            Showing {((pagination.page - 1) * pagination.limit) + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
          </p>
          <div className="flex gap-1">
            <button
              onClick={() => goToPage(pagination.page - 1)}
              disabled={pagination.page <= 1}
              className="px-3 py-1 border rounded text-sm disabled:opacity-50 hover:bg-gray-50"
            >
              Prev
            </button>
            {Array.from({ length: Math.min(pagination.totalPages, 5) }, (_, i) => {
              const start = Math.max(1, Math.min(pagination.page - 2, pagination.totalPages - 4));
              const p = start + i;
              if (p > pagination.totalPages) return null;
              return (
                <button
                  key={p}
                  onClick={() => goToPage(p)}
                  className={`px-3 py-1 border rounded text-sm ${p === pagination.page ? 'bg-blue-600 text-white' : 'hover:bg-gray-50'}`}
                >
                  {p}
                </button>
              );
            })}
            <button
              onClick={() => goToPage(pagination.page + 1)}
              disabled={pagination.page >= pagination.totalPages}
              className="px-3 py-1 border rounded text-sm disabled:opacity-50 hover:bg-gray-50"
            >
              Next
            </button>
          </div>
        </div>
      )}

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
                <p>Status: <span className="font-semibold capitalize">{selectedBooking.status}</span></p>
                <p>Payment Status: <span className="capitalize">{selectedBooking.payment_status}</span></p>
                <p>Payment Method: {selectedBooking.booking_type === 'bank' ? 'Bank Transfer' : 'Online'}</p>
                <p>Total: <span className="font-semibold">{formatPrice(selectedBooking.total_amount)}</span></p>
                {selectedBooking.discount_amount > 0 && (
                  <p className="text-green-700">Discount: -{formatPrice(selectedBooking.discount_amount)} ({selectedBooking.promo_code})</p>
                )}
                {selectedBooking.cancellation_pin && <p>PIN: <strong>{selectedBooking.cancellation_pin}</strong></p>}
              </div>
              <div className="border-t pt-2">
                <h3 className="font-semibold">Customer</h3>
                <p>{selectedBooking.customer_name}</p>
                <p>{selectedBooking.customer_phone}</p>
                <p>{selectedBooking.customer_email}</p>
              </div>
              <div className="border-t pt-2">
                <h3 className="font-semibold">Accommodation</h3>
                <p>Branch: {selectedBooking.branch_name} {selectedBooking.branch_location ? `(${selectedBooking.branch_location})` : ''}</p>
                <p>Room Type: {selectedBooking.type_name}</p>
                {selectedBooking.base_price && <p>Price: {formatPrice(selectedBooking.base_price)}/{selectedBooking.billing_type}</p>}
                <p>Check-in: {selectedBooking.check_in ? new Date(selectedBooking.check_in).toLocaleDateString() : 'N/A'}</p>
                <p>Check-out: {selectedBooking.check_out ? new Date(selectedBooking.check_out).toLocaleDateString() : 'N/A'}</p>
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

              {/* Rooms (from booking_rooms) */}
              {selectedBooking.rooms && selectedBooking.rooms.length > 0 && (
                <div className="border-t pt-2">
                  <h3 className="font-semibold">Rooms Booked</h3>
                  <ul className="list-disc list-inside text-sm">
                    {selectedBooking.rooms.map((r, i) => (
                      <li key={r.id || i}>{r.type_name || `Room Type #${r.room_type_id}`}{r.guest_name ? ` – ${r.guest_name}` : ''}</li>
                    ))}
                  </ul>
                </div>
              )}

              {selectedBooking.activities && selectedBooking.activities.length > 0 && (
                <div className="border-t pt-2">
                  <h3 className="font-semibold">Activities</h3>
                  <ul className="list-disc list-inside text-sm">
                    {selectedBooking.activities.map((a, i) => (
                      <li key={a.id || i}>{a.activity_name || `Activity #${a.activity_id}`} × {a.quantity} — {formatPrice(a.price * a.quantity)}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Payments */}
              {selectedBooking.payments && selectedBooking.payments.length > 0 && (
                <div className="border-t pt-2">
                  <h3 className="font-semibold">Payments</h3>
                  <ul className="text-sm space-y-1">
                    {selectedBooking.payments.map((p, i) => (
                      <li key={p.id || i} className="flex justify-between">
                        <span className="capitalize">{p.status}{p.tx_ref ? ` (${p.tx_ref})` : ''}</span>
                        <span>{formatPrice(p.amount)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
        </AdminLayout>
  );
}