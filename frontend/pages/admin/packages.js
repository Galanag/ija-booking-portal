import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';
import AdminLayout from '../../components/AdminLayout';
import { getImageUrl } from '../../lib/utils';

export default function AdminPackages() {
  const router = useRouter();
  const [packages, setPackages] = useState([]);
  const [branches, setBranches] = useState([]);
  const [token, setToken] = useState('');
  const [editingId, setEditingId] = useState(null);

  // Form fields
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [basePrice, setBasePrice] = useState('');
  const [branchId, setBranchId] = useState('');
  const [times, setTimes] = useState('');
  const [availability, setAvailability] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [included, setIncluded] = useState([]);   // array of { label, price }
  const [excluded, setExcluded] = useState([]);   // array of { label, price }
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [existingImage, setExistingImage] = useState(null);

  const [discountPercent, setDiscountPercent] = useState('');

  useEffect(() => {
    const tok = localStorage.getItem('token');
    if (!tok) { router.push('/admin/login'); return; }
    setToken(tok);
    loadData(tok);
  }, []);

  const loadData = async (tok) => {
    try {
      const [pkgRes, branchRes] = await Promise.all([
        api.get('/packages', { headers: { Authorization: `Bearer ${tok}` } }),
        api.get('/rooms/branches'),
      ]);
      setPackages(pkgRes.data);
      setBranches(branchRes.data);
    } catch (err) {
      console.error('Failed to load data for packages page:', err);
      alert('Failed to load data. Check console for details.');
    }
  };

  const resetForm = () => {
    setName(''); setDescription(''); setBasePrice(''); setBranchId('');
    setTimes(''); setAvailability(''); setIsActive(true);
    setIncluded([]); setExcluded([]); setImageFile(null); setImagePreview(null);
    setExistingImage(null);
    setEditingId(null);
  };

const handleEdit = (pkg) => {
  setEditingId(pkg.id);
  setName(pkg.name);
  setDescription(pkg.description || '');
  setBasePrice(pkg.base_price_per_person);
  setBranchId(pkg.branch_id);
  setTimes(pkg.times || '');
  setAvailability(pkg.availability || '');
  setIsActive(pkg.is_active === 1);

  // Convert old included/excluded strings to objects
  const fixItems = (items) =>
    (items || []).map(item =>
      typeof item === 'string' ? { label: item, price: 0 } : item
    );

  setIncluded(fixItems(pkg.included));
  setExcluded(fixItems(pkg.excluded));

  setExistingImage(pkg.image_url);
  setImagePreview(pkg.image_url ? getImageUrl(pkg.image_url) : null);
  setImageFile(null);
};

  const handleDelete = async (id) => {
    if (confirm('Delete this package?')) {
      await api.delete(`/packages/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      loadData(token);
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('branch_id', branchId);
    formData.append('name', name);
    formData.append('description', description);
    formData.append('base_price_per_person', basePrice);
    formData.append('times', times);
    formData.append('availability', availability);
    formData.append('is_active', isActive ? 1 : 0);
    formData.append('included', JSON.stringify(included));
    formData.append('excluded', JSON.stringify(excluded));

    formData.append('discount_percent', discountPercent || 0);
    if (imageFile) formData.append('image', imageFile);
    if (existingImage) formData.append('image_url', existingImage);

    try {
      if (editingId) {
        await api.put(`/packages/${editingId}`, formData, {
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' },
        });
      } else {
        await api.post('/packages', formData, {
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' },
        });
      }
      resetForm();
      loadData(token);
    } catch (err) {
      alert('Error: ' + (err.response?.data?.message || 'Failed to save'));
    }
  };

  // Helper to manage included items
  const addIncludedItem = () => setIncluded([...included, { label: '', price: 0 }]);
  const updateIncludedItem = (index, field, value) => {
    const updated = [...included];
    updated[index][field] = field === 'price' ? Number(value) : value;
    setIncluded(updated);
  };
  const removeIncludedItem = (index) => setIncluded(included.filter((_, i) => i !== index));

  // Helper to manage excluded items (now with price)
  const addExcludedItem = () => setExcluded([...excluded, { label: '', price: 0 }]);
  const updateExcludedItem = (index, field, value) => {
    const updated = [...excluded];
    updated[index][field] = field === 'price' ? Number(value) : value;
    setExcluded(updated);
  };
  const removeExcludedItem = (index) => setExcluded(excluded.filter((_, i) => i !== index));

  return (
    <AdminLayout>
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Package Management</h1>

      <div className="bg-white p-6 rounded-xl shadow mb-8">
        <h2 className="text-xl font-semibold mb-4">{editingId ? 'Edit Package' : 'Add New Package'}</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Name</label>
              <input type="text" value={name} onChange={e => setName(e.target.value)} className="w-full border rounded-lg p-2" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Branch</label>
              <select value={branchId} onChange={e => setBranchId(e.target.value)} className="w-full border rounded-lg p-2" required>
                <option value="">Select Branch</option>
                {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Base Price per Person (ETB)</label>
              <input type="number" step="0.01" value={basePrice} onChange={e => setBasePrice(e.target.value)} className="w-full border rounded-lg p-2" required />
            </div>
            <div>
  <label className="block text-sm font-medium text-gray-700">Discount %</label>
  <input type="number" step="0.1" value={discountPercent} onChange={e => setDiscountPercent(e.target.value)} className="w-full border rounded-lg p-2" />
</div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Duration / Times</label>
              <input type="text" value={times} onChange={e => setTimes(e.target.value)} placeholder="e.g., 3 days / 2 nights" className="w-full border rounded-lg p-2" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700">Description</label>
              <textarea value={description} onChange={e => setDescription(e.target.value)} className="w-full border rounded-lg p-2" rows="2" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700">Availability Info</label>
              <input type="text" value={availability} onChange={e => setAvailability(e.target.value)} className="w-full border rounded-lg p-2" placeholder="e.g., Available year-round" />
            </div>
          </div>

          {/* Included items */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-medium">Included Items (with optional per-person price)</h3>
              <button type="button" onClick={addIncludedItem} className="text-green-600 hover:underline">+ Add Item</button>
            </div>
            {included.map((item, idx) => (
              <div key={idx} className="flex gap-2 mb-2">
                <input type="text" value={item.label} onChange={e => updateIncludedItem(idx, 'label', e.target.value)} placeholder="Item description" className="flex-1 border rounded p-2" />
                <input type="number" value={item.price} onChange={e => updateIncludedItem(idx, 'price', e.target.value)} placeholder="Price (optional)" className="w-24 border rounded p-2" />
                <button type="button" onClick={() => removeIncludedItem(idx)} className="text-red-500">✕</button>
              </div>
            ))}
          </div>

          {/* Excluded items – now with price */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-medium">Excluded Items (with optional per-person price)</h3>
              <button type="button" onClick={addExcludedItem} className="text-green-600 hover:underline">+ Add Item</button>
            </div>
            {excluded.map((item, idx) => (
              <div key={idx} className="flex gap-2 mb-2">
                <input type="text" value={item.label} onChange={e => updateExcludedItem(idx, 'label', e.target.value)} placeholder="Item description" className="flex-1 border rounded p-2" />
                <input type="number" value={item.price} onChange={e => updateExcludedItem(idx, 'price', e.target.value)} placeholder="Price" className="w-24 border rounded p-2" />
                <button type="button" onClick={() => removeExcludedItem(idx)} className="text-red-500">✕</button>
              </div>
            ))}
          </div>

          {/* Image */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Image</label>
            <input type="file" onChange={handleImageChange} className="border rounded-lg p-2" accept="image/*" />
            {imagePreview && <img src={imagePreview} className="mt-2 h-24 object-cover rounded" />}
          </div>

          <div className="flex items-center gap-2">
            <input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)} />
            <label className="text-sm font-medium text-gray-700">Active</label>
          </div>

          <div className="flex gap-2">
            <button type="submit" className="bg-brand-primary text-white px-6 py-2 rounded-lg hover:bg-brand-dark transition">
              {editingId ? 'Update' : 'Create'}
            </button>
            <button type="button" onClick={resetForm} className="bg-gray-300 text-gray-700 px-6 py-2 rounded-lg">Cancel</button>
          </div>
        </form>
      </div>

      {/* Packages List – cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {packages.map(pkg => (
          <div key={pkg.id} className="bg-white rounded-xl shadow p-4">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-semibold text-lg">{pkg.name}</h3>
                <p className="text-sm text-gray-500">{pkg.branch_name}</p>
                <p className="text-sm font-medium mt-1">
                  ETB {pkg.base_price_per_person} / person &bull; {pkg.times || 'N/A'}
                  {pkg.discount_percent > 0 && (
  <p className="text-xs text-green-600">({pkg.discount_percent}% off)</p>
)}
                </p>
                <p className={`text-xs mt-1 ${pkg.is_active ? 'text-green-600' : 'text-red-600'}`}>
                  {pkg.is_active ? 'Active' : 'Inactive'}
                </p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => handleEdit(pkg)} className="text-blue-600 hover:underline text-sm">Edit</button>
                <button onClick={() => handleDelete(pkg.id)} className="text-red-600 hover:underline text-sm">Del</button>
              </div>
            </div>

            {/* Included items */}
            {pkg.included && pkg.included.length > 0 && (
              <div className="mt-3">
                <h4 className="text-xs font-medium text-gray-500 uppercase mb-1">Included</h4>
                <div className="flex flex-wrap gap-1">
                  {pkg.included.map((item, idx) => (
                    <span key={idx} className="bg-green-50 text-green-700 text-xs px-2 py-0.5 rounded-full">
                      {item.label} {item.price > 0 ? `(+ETB ${item.price})` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Excluded items – updated to show price */}
            {pkg.excluded && pkg.excluded.length > 0 && (
              <div className="mt-2">
                <h4 className="text-xs font-medium text-gray-500 uppercase mb-1">Excluded</h4>
                <div className="flex flex-wrap gap-1">
                  {pkg.excluded.map((item, idx) => (
                    <span key={idx} className="bg-red-50 text-red-600 text-xs px-2 py-0.5 rounded-full">
                      {item.label} {item.price > 0 ? `(+ETB ${item.price})` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </AdminLayout>
  );
}