import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';
import AdminLayout from '../../components/AdminLayout';
import { getImageUrl } from '../../lib/utils';

export default function AdminActivities() {
  const router = useRouter();
  const [activities, setActivities] = useState([]);
  const [branches, setBranches] = useState([]);
  const [token, setToken] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);

  // Form fields
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [branchId, setBranchId] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [images, setImages] = useState([]);           // File objects for new uploads
  const [previews, setPreviews] = useState([]);       // temporary preview URLs for new images
  const [existingImages, setExistingImages] = useState([]);  // existing image URLs when editing

  useEffect(() => {
    const tok = localStorage.getItem('token');
    if (!tok) { router.push('/admin/login'); return; }
    setToken(tok);
    loadData(tok);
  }, []);

  const loadData = async (tok) => {
    try {
      const [actRes, branchRes] = await Promise.all([
        api.get('/activities', { headers: { Authorization: `Bearer ${tok}` } }),
        api.get('/rooms/branches'),
      ]);
      setActivities(actRes.data);
      setBranches(branchRes.data);
    } catch (err) {
      if (err.response?.status === 401) { localStorage.clear(); router.push('/admin/login'); }
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setName('');
    setDescription('');
    setPrice('');
    setBranchId('');
    setIsActive(true);
    setImages([]);
    setPreviews([]);
    setExistingImages([]);
    setEditingId(null);
  };

  const handleEdit = (activity) => {
    setEditingId(activity.id);
    setName(activity.name);
    setDescription(activity.description || '');
    setPrice(activity.price.toString());
    setBranchId(activity.branch_id);
    setIsActive(activity.is_active === 1);
    setExistingImages(activity.image_urls || []);
    setImages([]);
    setPreviews([]);
  };

  const handleDelete = async (id) => {
    if (confirm('Delete this activity?')) {
      await api.delete(`/activities/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      loadData(token);
    }
  };

  const handleImageChange = (e) => {
    const files = Array.from(e.target.files);
    setImages(prev => [...prev, ...files]);
    files.forEach(file => {
      setPreviews(prev => [...prev, URL.createObjectURL(file)]);
    });
  };

  const removeNewImage = (index) => {
    setImages(prev => prev.filter((_, i) => i !== index));
    setPreviews(prev => prev.filter((_, i) => i !== index));
  };

  const removeExistingImage = (index) => {
    setExistingImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('name', name);
    formData.append('description', description);
    formData.append('price', price);
    formData.append('branch_id', branchId);
    formData.append('is_active', isActive ? 1 : 0);

    // If editing, append existing images array as JSON
    if (editingId) {
      formData.append('existing_images', JSON.stringify(existingImages));
    }

    // Append new image files
    images.forEach(file => formData.append('images', file));

    try {
      if (editingId) {
        await api.put(`/activities/${editingId}`, formData, {
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' },
        });
      } else {
        await api.post('/activities', formData, {
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' },
        });
      }
      resetForm();
      loadData(token);
    } catch (err) {
      alert('Error: ' + (err.response?.data?.message || 'Failed to save'));
    }
  };

  return (
    <AdminLayout>
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Activities Management</h1>

      {/* Form Card */}
      <div className="bg-white p-6 rounded-xl shadow mb-8">
        <h2 className="text-xl font-semibold mb-4">{editingId ? 'Edit Activity' : 'Add New Activity'}</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Name</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full border rounded-lg p-2" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Price (ETB)</label>
              <input type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full border rounded-lg p-2" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Branch / Destination</label>
              <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="w-full border rounded-lg p-2" required>
                <option value="">Select Branch</option>
                {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div className="flex items-center">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                <span className="text-sm font-medium text-gray-700">Active</span>
              </label>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Description</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} className="w-full border rounded-lg p-2" rows="3" />
          </div>

          {/* Image upload */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Images</label>
            {existingImages.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2">
                {existingImages.map((img, idx) => (
                  <div key={idx} className="relative">
                    <img src={getImageUrl(img)} className="h-20 w-20 object-cover rounded" />
                    <button type="button" onClick={() => removeExistingImage(idx)} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 text-xs">✕</button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-2 mb-2">
              {previews.map((src, idx) => (
                <div key={idx} className="relative">
                  <img src={src} className="h-20 w-20 object-cover rounded" />
                  <button type="button" onClick={() => removeNewImage(idx)} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 text-xs">✕</button>
                </div>
              ))}
            </div>
            <input type="file" multiple accept="image/*" onChange={handleImageChange} className="border rounded-lg p-2" />
          </div>

          <div className="flex gap-2">
            <button type="submit" className="bg-blue-900 text-white px-6 py-2 rounded-lg hover:bg-blue-800">
              {editingId ? 'Update' : 'Create'}
            </button>
            <button type="button" onClick={resetForm} className="bg-gray-300 text-gray-700 px-6 py-2 rounded-lg">Cancel</button>
          </div>
        </form>
      </div>

      {/* Activities List */}
      <div className="bg-white rounded-xl shadow overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Branch</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Price</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Active</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Images</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {activities.map(act => (
              <tr key={act.id}>
                <td className="px-6 py-4 whitespace-nowrap font-medium">{act.name}</td>
                <td className="px-6 py-4 whitespace-nowrap">{branches.find(b => b.id === act.branch_id)?.name || act.branch_id}</td>
                <td className="px-6 py-4 whitespace-nowrap">{act.price}</td>
                <td className="px-6 py-4 whitespace-nowrap">{act.is_active ? 'Yes' : 'No'}</td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {act.image_urls && act.image_urls.length > 0 ? (
                    <div className="flex gap-1">
                      {act.image_urls.slice(0, 3).map((img, i) => (
                        <img key={i} src={getImageUrl(img)} className="h-8 w-8 object-cover rounded" />
                      ))}
                      {act.image_urls.length > 3 && <span className="text-xs self-center">+{act.image_urls.length - 3}</span>}
                    </div>
                  ) : 'No images'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <button onClick={() => handleEdit(act)} className="text-blue-600 hover:underline mr-2">Edit</button>
                  <button onClick={() => handleDelete(act.id)} className="text-red-600 hover:underline">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminLayout>
  );
}