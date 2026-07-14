import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';
import AdminLayout from '../../components/AdminLayout';

export default function AdminUsers() {
  const router = useRouter();
  const [users, setUsers] = useState([]);
  const [token, setToken] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    full_name: '', email: '', password: '', role: 'super_admin', branch_id: ''
  });
  const [branches, setBranches] = useState([]);

  useEffect(() => {
    const tok = localStorage.getItem('token');
    if (!tok) { router.push('/admin/login'); return; }
    setToken(tok);
    loadData(tok);
  }, []);

  const loadData = async (tok) => {
    const [usersRes, branchesRes] = await Promise.all([
      api.get('/admin/users', { headers: { Authorization: `Bearer ${tok}` } }),
      api.get('/rooms/branches')
    ]);
    setUsers(usersRes.data);
    setBranches(branchesRes.data);
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const resetForm = () => {
    setForm({ full_name: '', email: '', password: '', role: 'super_admin', branch_id: '' });
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        // Update: password optional
        const payload = { ...form };
        if (!payload.password) delete payload.password;
        await api.put(`/admin/users/${editingId}`, payload, { headers: { Authorization: `Bearer ${token}` } });
      } else {
        await api.post('/admin/users', form, { headers: { Authorization: `Bearer ${token}` } });
      }
      resetForm();
      loadData(token);
    } catch (err) {
      alert('Error: ' + (err.response?.data?.message || ''));
    }
  };

  const handleEdit = (user) => {
    setEditingId(user.id);
    setForm({
      full_name: user.full_name,
      email: user.email,
      password: '',
      role: user.role,
      branch_id: user.branch_id || ''
    });
  };

  const handleDelete = async (id) => {
    if (confirm('Delete this user?')) {
      await api.delete(`/admin/users/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      loadData(token);
    }
  };

  return (
    <AdminLayout>
      <h1 className="text-3xl font-bold text-gray-800 mb-6">User Management</h1>

      <div className="bg-white p-6 rounded-xl shadow mb-8">
        <h2 className="text-xl font-semibold mb-4">{editingId ? 'Edit User' : 'Add New User'}</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input name="full_name" placeholder="Full Name" value={form.full_name} onChange={handleChange} className="border rounded p-2" required />
            <input name="email" type="email" placeholder="Email" value={form.email} onChange={handleChange} className="border rounded p-2" required />
            <input name="password" type="password" placeholder={editingId ? 'New password (leave blank to keep)' : 'Password'} value={form.password} onChange={handleChange} className="border rounded p-2" required={!editingId} />
            <select name="role" value={form.role} onChange={handleChange} className="border rounded p-2">
              {['super_admin','head_office','branch_manager','room_manager','receptionist','marketing'].map(r => (
                <option key={r} value={r}>{r.replace('_', ' ')}</option>
              ))}
            </select>
            <select name="branch_id" value={form.branch_id} onChange={handleChange} className="border rounded p-2">
              <option value="">No branch (if not applicable)</option>
              {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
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
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Email</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Role</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Branch</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {users.map(u => (
              <tr key={u.id}>
                <td className="px-6 py-4 whitespace-nowrap font-medium">{u.full_name}</td>
                <td className="px-6 py-4">{u.email}</td>
                <td className="px-6 py-4">{u.role.replace('_', ' ')}</td>
                <td className="px-6 py-4">{branches.find(b => b.id === u.branch_id)?.name || '—'}</td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <button onClick={() => handleEdit(u)} className="text-blue-600 hover:underline mr-2">Edit</button>
                  <button onClick={() => handleDelete(u.id)} className="text-red-600 hover:underline">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminLayout>
  );
}