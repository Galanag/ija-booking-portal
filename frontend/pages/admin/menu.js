import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';
import { useCurrency } from '../../lib/currency';

export default function AdminMenu() {
  const router = useRouter();

  const [token, setToken] = useState('');
  const [products, setProducts] = useState([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [search, setSearch] = useState('');
  const [parentCategory, setParentCategory] = useState('');
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editBranch, setEditBranch] = useState('');
  const [editParentCat, setEditParentCat] = useState('');
  const [editUom, setEditUom] = useState('Pcs');
  const [editImageFile, setEditImageFile] = useState(null);
  const [editImageUrl, setEditImageUrl] = useState('');
  const [bulkIds, setBulkIds] = useState([]);
  const [bulkActive, setBulkActive] = useState(true);

  useEffect(() => {
    if (!router.isReady) return;
    const tok = localStorage.getItem('token');
    if (!tok) { router.push('/admin/login'); return; }
    setToken(tok);
    loadPage(1);
  }, []);

  const loadPage = async (p) => {
    try {
      const res = await api.get(
        `/api/admin/menu?page=${p}&limit=${limit}&search=${search}&parent_category=${parentCategory}`
      );
      setProducts(res.data.rows);
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.clear();
        router.push('/admin/login');
      }
    }
  };

  const toggleItem = async (id) => {
    const prod = products.find((p) => p.id === id);
    if (!prod) return;
    await api.patch(`/api/admin/menu/${id}`, { is_active: !prod.is_active }, {
      headers: { Authorization: `Bearer ${token}` }
    });
    loadPage(page);
  };

  const handleBulkChange = (e) => {
    setBulkActive(e.target.checked);
    if (e.target.checked) {
      setBulkIds(products.map((p) => p.id));
    } else {
      setBulkIds([]);
    }
  };

  const selectItem = (id) => {
    setBulkIds(bulkIds.includes(id)
      ? bulkIds.filter((v) => v !== id)
      : [...bulkIds, id]);
  };

  const handleBulk = async () => {
    if (!bulkIds.length) return;
    await api.patch('/api/admin/menu/bulk', {
      ids: bulkIds,
      is_active: bulkActive,
    });
    setBulkIds([]);
    setBulkActive(true);
    loadPage(page);
  };

  const saveEdited = async () => {
    if (!editName || !editPrice) return;
    const payload = {
      name: editName,
      price: parseFloat(editPrice),
      branch: editBranch || null,
      parent_category: editParentCat || null,
      uom: editUom,
    };
    if (editImageFile) {
      const formData = new FormData();
      formData.append('image', editImageFile);
      await api.post(
        `/api/admin/menu/${editId}/image`,
        formData,
        { headers: { Authorization: `Bearer ${token}` } }
      );
    }
    await api.patch(`/api/admin/menu/${editId}`, payload, {
      headers: { Authorization: `Bearer ${token}` }
    });
    setIsEditOpen(false);
    setEditingId(null);
    setEditName('');
    setEditPrice('');
    setEditBranch('');
    setEditParentCat('');
    setEditUom('Pcs');
    setEditImageFile(null);
    setEditImageUrl('');
    loadPage(page);
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow mt-6">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Menu Management</h2>

      {/* Filters */}
      <div className="bg-gray-50 p-4 rounded mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 md:grid-cols-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Search</label>
            <input
              type="text"
              placeholder="Product name or code…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full border rounded-lg p-2"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Branch</label>
            <select
              value={parentCategory && parentCategory !== '' ? 'langano' : ''}
              onChange={(e) => setParentCategory(e.target.value)}
              className="w-full border rounded-lg p-2"
            >
              <option value="">All</option>
              <option value="langano">Langano</option>
              <option value="shabale">Shabale</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
            <select
              value={parentCategory}
              onChange={(e) => setParentCategory(e.target.value)}
              className="w-full border rounded-lg p-2"
            >
              <option value="">All</option>
              <option value="Food">Food</option>
              <option value="Beverage">Beverage</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(1)}
              className="text-xs text-brand-primary hover:underline"
            >
              Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Bulk actions */}
      <div className="bg-brand-green/5 border-l-4 border-brand-green p-4 mb-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-gray-700">
            <input
              type="checkbox"
              checked={bulkIds.length === products.length && products.length > 0}
              onChange={handleBulkChange}
              className="accent-brand-primary cursor-pointer"
            /> Select all
          </span>
          <span className="text-xs text-gray-500">
            {bulkIds.length} selected
          </span>
        </div>
        <button
          onClick={handleBulk}
          className="text-xs text-red-600 hover:underline"
          disabled={!bulkIds.length}
        >
          {bulkActive ? 'Deactivate selected' : 'Activate selected'}
        </button>
      </div>

      {/* Products table */}
      <div className="overflow-x-auto">
        <table className="min-w-full">
          <thead>
            <tr className="text-xs font-medium text-gray-600 border-b border-gray-200">
              <th className="p-3 select-all-th">
                <input
                  type="checkbox"
                  onChange={() => {
                    if (bulkIds.length === products.length) setBulkIds([]);
                    else setBulkIds(products.map((p) => p.id));
                  }}
                  className="accent-brand-primary cursor-pointer"
                /> Select all
              </th>
              <th className="p-3">Name</th>
              <th className="p-3">Branch</th>
              <th className="p-3">Category</th>
              <th className="p-3">Price</th>
              <th className="p-3">is_active</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr
                key={p.id}
                className="border-b transition-colors hover:bg-gray-50"
              >
                <td className="p-3 select-item-td">
                  <input
                    type="checkbox"
                    value={p.id}
                    checked={bulkIds.includes(p.id)}
                    onChange={() => selectItem(p.id)}
                    className="accent-brand-primary cursor-pointer"
                  />{' '}
                </td>
                <td className="p-3 truncate" title={p.name}>
                  {p.name}
                </td>
                <td className="p-3">
                  {p.branch === 'langano' ? 'Langano' : p.branch === 'shabale' ? 'Shabale' : p.branch}
                </td>
                <td className="p-3">
                  {p.parent_category || p.category || ''}
                </td>
                <td className="p-3">
                  {formatPrice(p.price)}
                </td>
                <td className="p-3">
                  {p.is_active ? 'Active' : 'Inactive'}
                </td>
                <td className="p-3">
                  <button
                    onClick={() => toggleItem(p.id)}
                    className="text-xs text-brand-red hover:underline"
                  >
                    {p.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
            {products.length === 0 && (
              <tr>
                <td colSpan="7" className="text-center text-gray-500 p-6">
                  No products found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Edit form drawer */}
      {isEditOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center p-4">
          <div className="bg-white rounded-xl p-6 max-w-sm w-full shadow-lg animate-slide-up">
            <h3 className="text-xl font-bold text-gray-800 mb-4">
              {editingId ? 'Edit Menu Product' : 'Add Menu Product'}
            </h3>

            <form onSubmit={async (e) => {
              e.preventDefault();
              const payload = {
                name: editName,
                price: parseFloat(editPrice),
                branch: editBranch || null,
                parent_category: editParentCat || null,
                uom: editUom,
              };
              if (editImageFile) {
                const formData = new FormData();
                formData.append('image', editImageFile);
                await api.post(
                  `/api/admin/menu/${editId}/image`,
                  formData,
                  { headers: { Authorization: `Bearer ${token}` } }
                );
              }
              await api.patch(
                `/api/admin/menu/${editId}`,
                payload,
                { headers: { Authorization: `Bearer ${token}` } }
              );
              setIsEditOpen(false);
              setEditingId(null);
              setEditName('');
              setEditPrice('');
              setEditBranch('');
              setEditParentCat('');
              setEditUom('Pcs');
              setEditImageFile(null);
              loadPage(page);
            }}>
              <input type="hidden" value={editingId || ''} name="id" />
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full border rounded-lg p-2"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Price</label>
                  <input
                    type="number"
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className="w-full border rounded-lg p-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Branch</label>
                  <select
                    value={editBranch}
                    onChange={(e) => setEditBranch(e.target.value)}
                    className="w-full border rounded-lg p-2"
                  >
                    <option value="">All</option>
                    <option value="langano">Langano</option>
                    <option value="shabale">Shabale</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Parent Category</label>
                  <select
                    value={editParentCat}
                    onChange={(e) => setEditParentCat(e.target.value)}
                    className="w-full border rounded-lg p-2"
                  >
                    <option value="">All</option>
                    <option value="Food">Food</option>
                    <option value="Beverage">Beverage</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">UOM</label>
                <select
                  value={editUom}
                  onChange={(e) => setEditUom(e.target.value)}
                  className="w-full border rounded-lg p-2"
                >
                  <option value="Pcs">Pcs</option>
                  <option value="Bottle">Bottle</option>
                  <option value="Cup">Cup</option>
                  <option value="Piece">Piece</option>
                </select>
                {editImageUrl && (
                  <img
                    src={editImageUrl}
                    className="mt-2 w-full h-32 object-cover rounded mb-2"
                  />
                )}
                <input
                  type="file"
                  onChange={(e) => {
                    const file = e.target.files[0];
                    setEditImageFile(file);
                    if (file) {
                      setEditImageUrl(URL.createObjectURL(file));
                    } else {
                      setEditImageUrl('');
                    }
                  }}
                  className="mt-2 w-full border rounded-lg p-2"
                />
              </div>
              <div className="flex justify-end mt-6">
                <button type="submit" className="text-xs text-brand-primary hover:underline">
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditOpen(false);
                    setEditingId(null);
                    setEditName('');
                    setEditPrice('');
                    setEditBranch('');
                    setEditParentCat('');
                    setEditUom('Pcs');
                    setEditImageFile(null);
                    setEditImageUrl('');
                  }}
                  className="text-xs text-gray-500 ml-2"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}