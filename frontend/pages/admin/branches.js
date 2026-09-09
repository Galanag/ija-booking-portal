import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';
import AdminLayout from '../../components/AdminLayout';
import { getImageUrl } from '../../lib/utils';

export default function AdminBranches() {
  const router = useRouter();
  const [branches, setBranches] = useState([]);
  const [token, setToken] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    name: '',
    slug: '',
    location: '',
    description: '',
    contact_phone: '',
    contact_email: '',
    entrance_fee: '',
    image: null,
  });
  const [imagePreview, setImagePreview] = useState(null);

  useEffect(() => {
    const tok = localStorage.getItem('token');
    if (!tok) { router.push('/admin/login'); return; }
    setToken(tok);
    loadBranches(tok);
  }, []);

  const loadBranches = async (tok) => {
    const res = await api.get('/admin/branches', { headers: { Authorization: `Bearer ${tok}` } });
    setBranches(res.data);
  };

  const handleChange = (e) => {
    if (e.target.name === 'image') {
      setForm({ ...form, image: e.target.files[0] });
      setImagePreview(URL.createObjectURL(e.target.files[0]));
    } else {
      setForm({ ...form, [e.target.name]: e.target.value });
    }
  };

  const resetForm = () => {
    setForm({
      name: '', slug: '', location: '', description: '',
      contact_phone: '', contact_email: '', entrance_fee: '', image: null
    });
    setImagePreview(null);
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    for (const key in form) {
      if (form[key] !== null) formData.append(key, form[key]);
    }
    try {
      if (editingId) {
        await api.put(`/admin/branches/${editingId}`, formData, {
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }
        });
      } else {
        await api.post('/admin/branches', formData, {
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }
        });
      }
      resetForm();
      loadBranches(token);
    } catch (err) {
      console.error('Branch save error:', err);
      const msg = err.response?.data?.message || err.response?.statusText || err.message || 'Unknown error';
      alert('Error: ' + msg);
    }
  };

  const handleEdit = (branch) => {
    setEditingId(branch.id);
    setForm({
      name: branch.name,
      slug: branch.slug,
      location: branch.location,
      description: branch.description || '',
      contact_phone: branch.contact_phone || '',
      contact_email: branch.contact_email || '',
      entrance_fee: branch.entrance_fee || '',
      image: null,
    });
    setImagePreview(branch.image_url ? getImageUrl(branch.image_url) : null);
  };

  const handleDelete = async (id) => {
    if (confirm('Delete this branch?')) {
      await api.delete(`/admin/branches/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      loadBranches(token);
    }
  };

  return (
    <AdminLayout>
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Destinations (Branches)</h1>

      <div className="bg-white p-6 rounded-xl shadow mb-8">
        <h2 className="text-xl font-semibold mb-4">{editingId ? 'Edit Branch' : 'Add New Branch'}</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input name="name" placeholder="Name" value={form.name} onChange={handleChange} className="border rounded p-2" required />
            <input name="slug" placeholder="Slug (unique)" value={form.slug} onChange={handleChange} className="border rounded p-2" required />
            <input name="location" placeholder="Location" value={form.location} onChange={handleChange} className="border rounded p-2" />
            <input name="contact_phone" placeholder="Phone" value={form.contact_phone} onChange={handleChange} className="border rounded p-2" />
            <input name="contact_email" placeholder="Email" value={form.contact_email} onChange={handleChange} className="border rounded p-2" />
            <input name="entrance_fee" type="number" placeholder="Entrance Fee (ETB)" value={form.entrance_fee} onChange={handleChange} className="border rounded p-2" />
            <textarea name="description" placeholder="Description" value={form.description} onChange={handleChange} className="border rounded p-2 md:col-span-2" rows="3" />
            <div>
              <label className="block text-sm font-medium mb-1">Image</label>
              <input type="file" name="image" onChange={handleChange} className="border rounded p-2" accept="image/*" />
              {imagePreview && (
                <img
                  src={imagePreview}
                  className="mt-2 h-24 object-cover rounded"
                  alt="Preview"
                />
              )}
            </div>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="bg-blue-900 text-white px-6 py-2 rounded-lg hover:bg-blue-800">{editingId ? 'Update' : 'Create'}</button>
            <button type="button" onClick={resetForm} className="bg-gray-300 text-gray-700 px-6 py-2 rounded-lg">Cancel</button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-xl shadow overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Location</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Image</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {branches.map(b => (
              <tr key={b.id}>
                <td className="px-6 py-4 whitespace-nowrap font-medium">{b.name}</td>
                <td className="px-6 py-4">{b.location}</td>
                <td className="px-6 py-4">
                  {b.image_url ? (
                    <img src={getImageUrl(b.image_url)} className="h-10 w-16 object-cover rounded" alt={b.name} />
                  ) : 'No image'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <button onClick={() => handleEdit(b)} className="text-blue-600 hover:underline mr-2">Edit</button>
                  <button onClick={() => handleDelete(b.id)} className="text-red-600 hover:underline">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminLayout>
  );
}