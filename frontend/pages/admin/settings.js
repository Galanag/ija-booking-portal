const [rateInput, setRateInput] = useState('');
useEffect(() => {
  api.get('/admin/settings').then(res => setRateInput(res.data.usd_exchange_rate || 55)).catch(() => {});
}, []);
const updateRate = async () => {
  await api.put('/admin/settings', { usd_exchange_rate: rateInput }, { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } });
  alert('Rate updated');
};
// JSX:
<div className="bg-white p-6 rounded-xl shadow mt-6">
  <h3 className="text-lg font-medium mb-2">Exchange Rate (ETB to USD)</h3>
  <input type="number" value={rateInput} onChange={e => setRateInput(e.target.value)} className="border p-2 rounded" />
  <button onClick={updateRate} className="ml-2 bg-blue-600 text-white px-4 py-2 rounded">Update</button>
</div>