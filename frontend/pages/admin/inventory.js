import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import api from '../../lib/api';
import AdminLayout from '../../components/AdminLayout';

const TABS = [
  { key: 'room', label: 'Rooms' },
  { key: 'activity', label: 'Activities' },
  { key: 'package', label: 'Packages' },
];

export default function AdminInventory() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('room');
  const [inventory, setInventory] = useState({ rooms: [], activities: [], packages: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;

  useEffect(() => {
    if (!token) { router.push('/admin/login'); return; }
    loadInventory();
  }, [token]);

  const loadInventory = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/inventory');
      setInventory(res.data);
    } catch (err) {
      setError('Failed to load inventory');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (type, id) => {
    if (!window.confirm('Are you sure you want to delete this item?')) return;
    try {
      await api.delete(`/admin/inventory/${id}?type=${type}`);
      loadInventory();
    } catch (err) {
      alert('Failed to delete');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const { type, item } = editing;
      const payload = {
        type,
        capacity: item.capacity ? parseInt(item.capacity) : undefined,
        price: item.price ? parseFloat(item.price) : undefined,
        active: item.active,
      };
      if (item.id) {
        await api.put(`/admin/inventory/${item.id}`, payload);
      }
      setEditing(null);
      loadInventory();
    } catch (err) {
      alert('Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (type, item) => {
    setEditing({
      type,
      item: {
        id: item.id,
        capacity: item.capacity ?? '',
        price: item.price ?? '',
        active: item.active ?? 1,
      },
    });
  };

  const currentItems = activeTab === 'room' ? inventory.rooms
    : activeTab === 'activity' ? inventory.activities
    : inventory.packages;

  if (loading) return <AdminLayout><div className="p-6">Loading inventory...</div></AdminLayout>;

  return (
    <AdminLayout>
      <Head><title>Inventory – IJA Admin</title></Head>
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Inventory Management</h1>

      {error && <p className="text-red-500 mb-4">{error}</p>}

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        {TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 rounded-lg font-medium ${
              activeTab === tab.key ? 'bg-blue-600 text-white' : 'bg-white text-gray-700 hover:bg-gray-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Items Table */}
      <div className="bg-white rounded-xl shadow overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">ID</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Branch</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Capacity</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Price</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Active</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {currentItems.map(item => (
              <tr key={item.id}>
                <td className="px-6 py-4 text-sm text-gray-900">{item.id}</td>
                <td className="px-6 py-4 text-sm font-medium text-gray-900">{item.name}</td>
                <td className="px-6 py-4 text-sm text-gray-500">{item.branch_name}</td>
                <td className="px-6 py-4 text-sm text-gray-500">{item.capacity ?? '—'}</td>
                <td className="px-6 py-4 text-sm text-gray-500">ETB {Number(item.price).toFixed(2)}</td>
                <td className="px-6 py-4 text-sm">
                  <span className={`px-2 py-0.5 rounded-full text-xs ${item.active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                    {item.active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-6 py-4 text-sm font-medium">
                  <button onClick={() => startEdit(activeTab, item)} className="text-blue-600 hover:text-blue-900 mr-2">Edit</button>
                  <button onClick={() => handleDelete(activeTab, item.id)} className="text-red-600 hover:text-red-900">Delete</button>
                </td>
              </tr>
            ))}
            {currentItems.length === 0 && (
              <tr><td colSpan={7} className="px-6 py-8 text-center text-gray-400">No items found.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-xl shadow-lg p-6 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Edit {editing.type}</h2>
              <button onClick={() => setEditing(null)} className="text-gray-500 hover:text-gray-800 text-2xl">&times;</button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              {editing.type === 'room' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700">Capacity (adults)</label>
                  <input
                    type="number"
                    value={editing.item.capacity}
                    onChange={e => setEditing({ ...editing, item: { ...editing.item, capacity: e.target.value } })}
                    className="w-full border rounded-lg p-2"
                    min={1}
                  />
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700">Price (ETB)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editing.item.price}
                  onChange={e => setEditing({ ...editing, item: { ...editing.item, price: e.target.value } })}
                  className="w-full border rounded-lg p-2"
                  min={0}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Status</label>
                <select
                  value={editing.item.active}
                  onChange={e => setEditing({ ...editing, item: { ...editing.item, active: parseInt(e.target.value) } })}
                  className="w-full border rounded-lg p-2"
                >
                  <option value={1}>Active</option>
                  <option value={0}>Inactive</option>
                </select>
              </div>
              <div className="flex gap-2">
                <button type="submit" disabled={saving} className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50">
                  {saving ? 'Saving...' : 'Save'}
                </button>
                <button type="button" onClick={() => setEditing(null)} className="flex-1 border border-gray-300 py-2 rounded-lg hover:bg-gray-50">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}