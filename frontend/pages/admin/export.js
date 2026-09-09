import { useState } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import api from '../../lib/api';
import AdminLayout from '../../components/AdminLayout';

export default function AdminExport() {
  const router = useRouter();
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [type, setType] = useState('bookings');
  const [groupBy, setGroupBy] = useState('month');
  const [downloading, setDownloading] = useState(false);

  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;

  const handleExport = async () => {
    if (!token) { router.push('/admin/login'); return; }
    setDownloading(true);
    try {
      const params = new URLSearchParams();
      if (startDate) params.append('start_date', startDate);
      if (endDate) params.append('end_date', endDate);
      if (type === 'revenue') params.append('groupBy', groupBy);

      const endpoint = type === 'bookings' ? '/admin/export/bookings' : '/admin/export/revenue';
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}${endpoint}?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = type === 'bookings' ? 'bookings.xlsx' : 'revenue.xlsx';
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert('Export failed');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <AdminLayout>
      <Head><title>Export – IJA Admin</title></Head>
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Export Center</h1>

      <div className="bg-white rounded-xl shadow p-6 max-w-lg">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Export Type</label>
            <select
              value={type}
              onChange={e => setType(e.target.value)}
              className="w-full border rounded-lg p-2"
            >
              <option value="bookings">Bookings</option>
              <option value="revenue">Revenue</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              className="w-full border rounded-lg p-2"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              className="w-full border rounded-lg p-2"
            />
          </div>

          {type === 'revenue' && (
            <div>
              <label className="block text-sm font-medium text-gray-700">Group By</label>
              <select
                value={groupBy}
                onChange={e => setGroupBy(e.target.value)}
                className="w-full border rounded-lg p-2"
              >
                <option value="month">Month</option>
                <option value="product">Product Type</option>
              </select>
            </div>
          )}

          <button
            onClick={handleExport}
            disabled={downloading}
            className="w-full bg-green-600 text-white py-2 rounded-lg hover:bg-green-700 disabled:opacity-50"
          >
            {downloading ? 'Generating...' : 'Generate & Download Excel'}
          </button>
        </div>
      </div>
    </AdminLayout>
  );
}