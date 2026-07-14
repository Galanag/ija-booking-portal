import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';
import AdminLayout from '../../components/AdminLayout';

export default function AdminFood() {
  const router = useRouter();
  const [token, setToken] = useState('');
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [branches, setBranches] = useState([]);
  const [selectedBranch, setSelectedBranch] = useState(null);
  const [showCatForm, setShowCatForm] = useState(false);
  const [showItemForm, setShowItemForm] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('items');

  const [catName, setCatName] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [itemCat, setItemCat] = useState('');
  const [itemAvail, setItemAvail] = useState(true);

  useEffect(() => {
    const tok = localStorage.getItem('token');
    if (!tok) { router.push('/admin/login'); return; }
    setToken(tok);
    loadData(tok);
  }, []);

  const loadData = async (tok) => {
    try {
      const [catsRes, itemsRes, branchesRes, ordersRes] = await Promise.all([
        api.get('/food/categories', { headers: { Authorization: `Bearer ${tok}` } }),
        api.get('/food/items', { headers: { Authorization: `Bearer ${tok}` } }),
        api.get('/rooms/branches'),
        api.get('/food/orders', { headers: { Authorization: `Bearer ${tok}` } })
      ]);
      setCategories(catsRes.data);
      setItems(itemsRes.data);
      setBranches(branchesRes.data);
      if (branchesRes.data.length > 0) setSelectedBranch(branchesRes.data[0].id);
      setOrders(ordersRes.data);
    } catch (err) {
      if (err.response?.status === 401) { localStorage.clear(); router.push('/admin/login'); }
    }
  };

  const handleCreateCategory = async () => {
    await api.post('/food/categories', { branch_id: selectedBranch, category_name: catName }, { headers: { Authorization: `Bearer ${token}` } });
    setShowCatForm(false);
    setCatName('');
    loadData(token);
  };

  const handleUpdateCategory = async (id) => {
    await api.put(`/food/categories/${id}`, { category_name: catName, branch_id: selectedBranch }, { headers: { Authorization: `Bearer ${token}` } });
    setEditingCat(null);
    loadData(token);
  };

  const handleDeleteCategory = async (id) => {
    if (confirm('Delete category?')) {
      await api.delete(`/food/categories/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      loadData(token);
    }
  };

  const handleCreateItem = async () => {
    await api.post('/food/items', {
      category_id: itemCat,
      name: itemName,
      description: itemDesc,
      price: parseFloat(itemPrice),
      is_available: itemAvail
    }, { headers: { Authorization: `Bearer ${token}` } });
    setShowItemForm(false);
    setItemName(''); setItemDesc(''); setItemPrice(''); setItemCat('');
    loadData(token);
  };

  const handleUpdateItem = async (id) => {
    await api.put(`/food/items/${id}`, {
      name: itemName,
      description: itemDesc,
      price: parseFloat(itemPrice),
      is_available: itemAvail,
      category_id: itemCat
    }, { headers: { Authorization: `Bearer ${token}` } });
    setEditingItem(null);
    loadData(token);
  };

  const handleDeleteItem = async (id) => {
    if (confirm('Delete item?')) {
      await api.delete(`/food/items/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      loadData(token);
    }
  };

  const updateOrderStatus = async (orderId, newStatus) => {
    await api.put(`/food/orders/${orderId}`, { status: newStatus }, { headers: { Authorization: `Bearer ${token}` } });
    loadData(token);
  };

  return (
    <AdminLayout>
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Food Management</h1>

      {/* Branch Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {branches.map(branch => (
          <button
            key={branch.id}
            onClick={() => setSelectedBranch(branch.id)}
            className={`px-4 py-2 rounded-full text-sm font-medium transition ${
              selectedBranch === branch.id
                ? 'bg-brand-primary text-white shadow'
                : 'bg-white text-gray-700 border hover:bg-gray-50'
            }`}
          >
            {branch.name}
          </button>
        ))}
      </div>

      <div className="flex gap-2 mb-6">
        <button onClick={() => setActiveTab('items')} className={`px-4 py-2 rounded ${activeTab==='items' ? 'bg-brand-primary text-white' : 'bg-white'}`}>Items & Categories</button>
        <button onClick={() => setActiveTab('orders')} className={`px-4 py-2 rounded ${activeTab==='orders' ? 'bg-brand-primary text-white' : 'bg-white'}`}>Orders</button>
      </div>

      {activeTab === 'items' && selectedBranch && (
        <>
          <div className="bg-white p-6 rounded-xl shadow mb-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">Categories</h2>
              <button onClick={() => setShowCatForm(!showCatForm)} className="bg-brand-primary text-white px-4 py-2 rounded-lg">+ Add Category</button>
            </div>
            {showCatForm && (
              <div className="flex gap-2 mb-4">
                <input placeholder="Category name" value={catName} onChange={e => setCatName(e.target.value)} className="border rounded p-2 flex-1" />
                <button onClick={handleCreateCategory} className="bg-green-600 text-white px-4 py-2 rounded-lg">Save</button>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {categories.filter(c => c.branch_id == selectedBranch).map(cat => (
                <div key={cat.id} className="border p-4 rounded-lg flex justify-between items-center">
                  {editingCat === cat.id ? (
                    <div className="flex gap-2">
                      <input value={catName} onChange={e => setCatName(e.target.value)} className="border p-1 w-24" />
                      <button onClick={() => handleUpdateCategory(cat.id)} className="text-green-600">✓</button>
                      <button onClick={() => setEditingCat(null)} className="text-red-600">✕</button>
                    </div>
                  ) : (
                    <>
                      <span>{cat.category_name}</span>
                      <div>
                        <button onClick={() => { setEditingCat(cat.id); setCatName(cat.category_name); }} className="text-blue-600 mr-2">Edit</button>
                        <button onClick={() => handleDeleteCategory(cat.id)} className="text-red-600">Del</button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl shadow">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">Items</h2>
              <button onClick={() => setShowItemForm(!showItemForm)} className="bg-brand-primary text-white px-4 py-2 rounded-lg">+ Add Item</button>
            </div>
            {showItemForm && (
              <div className="flex flex-wrap gap-2 mb-4">
                <select value={itemCat} onChange={e => setItemCat(e.target.value)} className="border rounded p-2">
                  <option value="">Select Category</option>
                  {categories.filter(c => c.branch_id == selectedBranch).map(c => <option key={c.id} value={c.id}>{c.category_name}</option>)}
                </select>
                <input placeholder="Item name" value={itemName} onChange={e => setItemName(e.target.value)} className="border rounded p-2" />
                <input placeholder="Description" value={itemDesc} onChange={e => setItemDesc(e.target.value)} className="border rounded p-2" />
                <input placeholder="Price" type="number" step="0.01" value={itemPrice} onChange={e => setItemPrice(e.target.value)} className="border rounded p-2 w-24" />
                <label className="flex items-center gap-1"><input type="checkbox" checked={itemAvail} onChange={e => setItemAvail(e.target.checked)} /> Available</label>
                <button onClick={handleCreateItem} className="bg-green-600 text-white px-4 py-2 rounded-lg">Save</button>
              </div>
            )}
            <table className="min-w-full">
              <thead><tr><th>Name</th><th>Category</th><th>Price</th><th>Available</th><th>Actions</th></tr></thead>
              <tbody>
                {items.filter(item => categories.find(c => c.id === item.category_id)?.branch_id == selectedBranch).map(item => (
                  <tr key={item.id} className="border-t">
                    {editingItem === item.id ? (
                      <>
                        <td><input value={itemName} onChange={e => setItemName(e.target.value)} className="border p-1" /></td>
                        <td>
                          <select value={itemCat} onChange={e => setItemCat(e.target.value)}>
                            {categories.filter(c => c.branch_id == selectedBranch).map(c => <option key={c.id} value={c.id}>{c.category_name}</option>)}
                          </select>
                        </td>
                        <td><input type="number" step="0.01" value={itemPrice} onChange={e => setItemPrice(e.target.value)} className="w-20 border p-1" /></td>
                        <td><input type="checkbox" checked={itemAvail} onChange={e => setItemAvail(e.target.checked)} /></td>
                        <td>
                          <button onClick={() => handleUpdateItem(item.id)} className="text-green-600 mr-2">✓</button>
                          <button onClick={() => setEditingItem(null)} className="text-red-600">✕</button>
                        </td>
                      </>
                    ) : (
                      <>
                        <td>{item.name}</td>
                        <td>{categories.find(c => c.id === item.category_id)?.category_name || item.category_id}</td>
                        <td>${item.price}</td>
                        <td>{item.is_available ? 'Yes' : 'No'}</td>
                        <td>
                          <button onClick={() => { setEditingItem(item.id); setItemName(item.name); setItemDesc(item.description); setItemPrice(item.price); setItemCat(item.category_id); setItemAvail(Boolean(item.is_available)); }} className="text-blue-600 mr-2">Edit</button>
                          <button onClick={() => handleDeleteItem(item.id)} className="text-red-600">Del</button>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {activeTab === 'orders' && (
        <div className="bg-white p-6 rounded-xl shadow">
          <h2 className="text-xl font-semibold mb-4">Food Orders</h2>
          {orders.filter(order => selectedBranch ? order.branch_id == selectedBranch : true).map(order => (
            <div key={order.id} className="border p-4 mb-4 rounded-lg">
              <div className="flex justify-between">
                <div>
                  <p><strong>Ref:</strong> {order.order_ref}</p>
                  <p><strong>Customer:</strong> {order.customer_name} ({order.customer_phone})</p>
                  <p><strong>Branch:</strong> {order.branch_name}</p>
                  <p><strong>Delivery:</strong> {order.delivery_option} {order.delivery_address && `- ${order.delivery_address}`}</p>
                  <p><strong>Status:</strong> <span className="font-semibold">{order.status}</span></p>
                  <p><strong>Total:</strong> ${order.total_amount}</p>
                  <div className="mt-2">
                    <strong>Items:</strong>
                    <ul className="list-disc ml-5">
                      {order.items.map(it => (
                        <li key={it.id}>{it.item_name} x {it.quantity} = ${it.price * it.quantity}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  {order.status === 'pending' && (
                    <button onClick={() => updateOrderStatus(order.id, 'preparing')} className="bg-yellow-500 text-white px-3 py-1 rounded">Start Preparing</button>
                  )}
                  {order.status === 'preparing' && (
                    <button onClick={() => updateOrderStatus(order.id, 'ready')} className="bg-green-600 text-white px-3 py-1 rounded">Mark Ready</button>
                  )}
                  {order.status === 'ready' && (
                    <button onClick={() => updateOrderStatus(order.id, 'delivered')} className="bg-blue-600 text-white px-3 py-1 rounded">Delivered</button>
                  )}
                  {order.status !== 'cancelled' && order.status !== 'delivered' && (
                    <button onClick={() => updateOrderStatus(order.id, 'cancelled')} className="bg-red-600 text-white px-3 py-1 rounded">Cancel</button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}