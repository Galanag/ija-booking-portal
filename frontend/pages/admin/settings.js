import { useState, useEffect } from 'react';
import api from '../../lib/api';

export default function AdminSettings() {
  const [rateInput, setRateInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    api.get('/admin/settings')
      .then(res => setRateInput(res.data.usd_exchange_rate || 55))
      .catch(() => {});
  }, []);

  const updateRate = async () => {
    setSaving(true);
    setMessage('');
    try {
      await api.put('/admin/settings', { usd_exchange_rate: Number(rateInput) });
      setMessage('Exchange rate updated successfully');
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to update rate');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow mt-6">
      <h3 className="text-lg font-medium mb-2">Exchange Rate (ETB to USD)</h3>
      <input
        type="number"
        value={rateInput}
        onChange={e => setRateInput(e.target.value)}
        className="border p-2 rounded"
        aria-label="USD exchange rate"
      />
      <button
        onClick={updateRate}
        disabled={saving}
        className="ml-2 bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-50"
      >
        {saving ? 'Updating...' : 'Update'}
      </button>
      {message && <p className="mt-2 text-sm text-gray-600">{message}</p>}
    </div>
  );
}