import { useState, useEffect } from 'react';
import Head from 'next/head';
import api from '../lib/api';
import { useCart } from '../lib/cart';
import { useCurrency } from '../lib/currency';

export default function FoodAndActivities() {
  const [branches, setBranches] = useState([]);
  const [selectedBranch, setSelectedBranch] = useState(null);
  const [categories, setCategories] = useState([]);
  const [foodItems, setFoodItems] = useState([]);
  const [activities, setActivities] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [cart, setCart] = useState([]);
  const [checkoutStep, setCheckoutStep] = useState(0);
  const [customer, setCustomer] = useState({
    name: '',
    phone: '',
    email: '',
    booking_id: '',
    delivery_option: 'pickup',
    address: ''
  });
  const [orderResult, setOrderResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const { addActivity } = useCart();
  const { formatPrice } = useCurrency();   // ✅ added

  useEffect(() => {
    api.get('/rooms/branches')
      .then(res => {
        setBranches(res.data);
        if (res.data.length > 0) setSelectedBranch(res.data[0].id);
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (!selectedBranch) return;
    api.get('/food/menu', { params: { branchId: selectedBranch } })
      .then(res => {
        setCategories(res.data.categories || []);
        setFoodItems(res.data.items || []);
      })
      .catch(console.error);
    api.get(`/activities/branch/${selectedBranch}`)
      .then(res => setActivities(res.data || []))
      .catch(console.error);
  }, [selectedBranch]);

  const addToCart = (item) => {
    setCart(prev => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) {
        return prev.map(i => i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, { id: item.id, name: item.name, price: item.price, quantity: 1 }];
    });
  };

  const removeFromCart = (id) => {
    setCart(prev => prev.filter(i => i.id !== id));
  };

  const updateQuantity = (id, qty) => {
    if (qty <= 0) {
      removeFromCart(id);
      return;
    }
    setCart(prev => prev.map(i => i.id === id ? { ...i, quantity: qty } : i));
  };

  const cartTotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);

  const handleFoodCheckout = () => setCheckoutStep(1);

  const submitFoodOrder = async () => {
    setLoading(true);
    try {
      const res = await api.post('/food/order', {
        branch_id: selectedBranch,
        customer_name: customer.name,
        customer_phone: customer.phone,
        customer_email: customer.email,
        booking_id: customer.booking_id || null,
        delivery_option: customer.delivery_option,
        delivery_address: customer.delivery_option === 'delivery' ? customer.address : null,
        items: cart.map(i => ({ id: i.id, quantity: i.quantity }))
      });
      setOrderResult(res.data);
      setCart([]);
    } catch (err) {
      alert('Order failed: ' + (err.response?.data?.message || 'Server error'));
    } finally {
      setLoading(false);
    }
  };

  if (orderResult) {
    return (
      <div className="min-h-screen bg-gray-50 p-6 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-xl shadow-md p-8 text-center">
          <h2 className="text-2xl font-bold text-green-600 mb-4">Order Placed!</h2>
          {orderResult.booking_valid ? (
            <div>
              <p className="text-gray-700">Reference: <strong>{orderResult.order_ref}</strong></p>
              <p className="text-gray-700">Total: {formatPrice(orderResult.total_amount)}</p>
              <p className="text-sm text-gray-500 mt-2">Your order will be delivered to your room.</p>
            </div>
          ) : (
            <div>
              <p className="text-gray-700">Reference: <strong>{orderResult.order_ref}</strong></p>
              <p className="text-gray-700">Total: {formatPrice(orderResult.total_amount)}</p>
              <p className="text-sm text-gray-500 mt-2">
                Your order has been received. Our team will contact you at {customer.phone || customer.email} for confirmation.
              </p>
            </div>
          )}
          <button
            onClick={() => {
              setOrderResult(null);
              setCheckoutStep(0);
              setCustomer({ name: '', phone: '', email: '', booking_id: '', delivery_option: 'pickup', address: '' });
            }}
            className="mt-6 bg-brand-primary text-white px-6 py-2 rounded-lg"
          >
            Order Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>Food & Activities – IJA Resorts</title>
        <meta name="description" content="Order delicious meals and book exciting activities at our resorts." />
      </Head>

      <div className="min-h-screen bg-gray-50 flex">
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="lg:hidden fixed bottom-4 left-4 z-50 bg-brand-primary text-white p-3 rounded-full shadow-lg"
        >
          {sidebarOpen ? '✕' : '🏨'}
        </button>

        <div className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-white shadow-xl transform transition-transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}>
          <div className="p-4">
            <h2 className="text-xl font-bold text-brand-primary mb-4">Our Resorts</h2>
            <nav className="space-y-1">
              {branches.map(branch => (
                <button
                  key={branch.id}
                  onClick={() => { setSelectedBranch(branch.id); setSidebarOpen(false); }}
                  className={`w-full text-left py-2 px-3 rounded-lg transition ${
                    selectedBranch === branch.id ? 'bg-brand-primary text-white font-semibold' : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  {branch.name}
                </button>
              ))}
            </nav>
          </div>
        </div>

        {sidebarOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-30 z-30 lg:hidden" onClick={() => setSidebarOpen(false)} />
        )}

        <div className="flex-1 p-6">
          <h1 className="text-3xl font-bold text-brand-primary mb-6">
            {branches.find(b => b.id === selectedBranch)?.name || 'Select a Resort'}
          </h1>

          {selectedBranch && checkoutStep === 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <h2 className="text-2xl font-semibold text-gray-800 mb-4">Food Menu</h2>
                {categories.map(cat => (
                  <div key={cat.id} className="mb-8">
                    <h3 className="text-xl font-medium text-brand-primary mb-3">{cat.category_name}</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {foodItems.filter(it => it.category_id === cat.id).map(item => (
                        <div key={item.id} className="bg-white rounded-xl shadow p-4 flex justify-between items-center">
                          <div>
                            <h4 className="font-semibold">{item.name}</h4>
                            {item.description && <p className="text-sm text-gray-500">{item.description}</p>}
                            <p className="text-brand-primary font-bold">{formatPrice(item.price)}</p>   {/* ✅ currency */}
                          </div>
                          <button onClick={() => addToCart(item)} className="bg-brand-primary text-white px-4 py-2 rounded-lg hover:bg-brand-dark transition">
                            Add
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                {activities.length > 0 && (
                  <div className="mt-8">
                    <h2 className="text-2xl font-semibold text-gray-800 mb-4">Activities</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {activities.map(act => (
                        <div key={act.id} className="bg-white rounded-xl shadow p-4 flex justify-between items-center">
                          <div>
                            <h4 className="font-semibold">{act.name}</h4>
                            {act.description && <p className="text-sm text-gray-500">{act.description}</p>}
                            <p className="text-brand-primary font-bold">{formatPrice(act.price)}</p>   {/* ✅ currency */}
                          </div>
                          <button onClick={() => addActivity(act)} className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700">
                            + Add to Cart
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="lg:col-span-1">
                <div className="bg-white rounded-xl shadow p-6 sticky top-6">
                  <h3 className="text-xl font-bold mb-4">Food Cart</h3>
                  {cart.length === 0 ? (
                    <p className="text-gray-500">No food items</p>
                  ) : (
                    <>
                      {cart.map(item => (
                        <div key={item.id} className="flex justify-between items-center mb-2 pb-2 border-b">
                          <div>
                            <p className="font-medium">{item.name}</p>
                            <div className="flex items-center gap-2 text-sm">
                              <button onClick={() => updateQuantity(item.id, item.quantity - 1)} className="bg-gray-200 px-2 rounded">−</button>
                              <span>{item.quantity}</span>
                              <button onClick={() => updateQuantity(item.id, item.quantity + 1)} className="bg-gray-200 px-2 rounded">+</button>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold">{formatPrice(item.price * item.quantity)}</p>   {/* ✅ currency */}
                            <button onClick={() => removeFromCart(item.id)} className="text-red-500 text-xs">Remove</button>
                          </div>
                        </div>
                      ))}
                      <div className="mt-4 pt-2 border-t font-bold text-lg flex justify-between">
                        <span>Total:</span>
                        <span>{formatPrice(cartTotal)}</span>   {/* ✅ currency */}
                      </div>
                      <button onClick={handleFoodCheckout} className="w-full mt-4 bg-brand-primary text-white py-2 rounded-lg hover:bg-brand-dark transition">
                        Checkout Food
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {checkoutStep === 1 && (
            <div className="max-w-2xl mx-auto bg-white rounded-xl shadow-md p-6 mt-6">
              <h2 className="text-2xl font-bold mb-4">Your Details</h2>
              <div className="space-y-4">
                <input placeholder="Full Name" value={customer.name} onChange={e => setCustomer({ ...customer, name: e.target.value })} className="w-full border rounded-lg p-2" required />
                <input placeholder="Phone" value={customer.phone} onChange={e => setCustomer({ ...customer, phone: e.target.value })} className="w-full border rounded-lg p-2" required />
                <input placeholder="Email" type="email" value={customer.email} onChange={e => setCustomer({ ...customer, email: e.target.value })} className="w-full border rounded-lg p-2" required />
                <input placeholder="Booking Order ID (optional)" value={customer.booking_id} onChange={e => setCustomer({ ...customer, booking_id: e.target.value })} className="w-full border rounded-lg p-2" />
                <select value={customer.delivery_option} onChange={e => setCustomer({ ...customer, delivery_option: e.target.value })} className="w-full border rounded-lg p-2">
                  <option value="pickup">Pickup</option>
                  <option value="delivery">Delivery</option>
                </select>
                {customer.delivery_option === 'delivery' && (
                  <textarea placeholder="Delivery address" value={customer.address} onChange={e => setCustomer({ ...customer, address: e.target.value })} className="w-full border rounded-lg p-2" />
                )}
                <div className="flex gap-4">
                  <button onClick={() => setCheckoutStep(0)} className="flex-1 bg-gray-300 py-2 rounded-lg">Back</button>
                  <button onClick={submitFoodOrder} disabled={loading} className="flex-1 bg-brand-primary text-white py-2 rounded-lg hover:bg-brand-dark disabled:opacity-50">
                    {loading ? 'Placing order...' : `Place Order (${formatPrice(cartTotal)})`}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}