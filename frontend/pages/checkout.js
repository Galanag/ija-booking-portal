import { useState } from 'react';
import { useCart } from '../lib/cart';
import api from '../lib/api';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { useCurrency } from '../lib/currency';

export default function Checkout() {
  const { cartItems, roomSelections, clearCart } = useCart();
  const { formatPrice } = useCurrency();
  const router = useRouter();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('chapa');
  const [receiptFile, setReceiptFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Calculate totals
  let roomCost = 0;
  let nights = 0;
  if (roomSelections.length > 0) {
    const firstRoom = roomSelections[0];
    nights = Math.ceil(
      (new Date(firstRoom.checkOut) - new Date(firstRoom.checkIn)) /
        (1000 * 60 * 60 * 24)
    );
    for (const room of roomSelections) {
      roomCost += room.pricePerNight * nights * room.quantity;
    }
  }
  const activitiesCost = cartItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const grandTotal = roomCost + activitiesCost;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || !phone || !email) {
      setError('Please fill all details');
      return;
    }
    if (roomSelections.length === 0 && cartItems.length === 0) {
      setError('Your cart is empty');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const roomsPayload =
        roomSelections.length > 0
          ? roomSelections.map((room) => ({
              room_type_id: room.roomTypeId,
              quantity: room.quantity,
              guest_names: room.guestNames,
            }))
          : [];

      const bookingData = {
        customer_name: name,
        customer_phone: phone,
        customer_email: email,
        check_in: roomSelections[0]?.checkIn || null,
        check_out: roomSelections[0]?.checkOut || null,
        booking_type: paymentMethod === 'bank' ? 'bank' : 'order_only',
        rooms: roomsPayload,
        activities: cartItems.map((item) => ({
          id: item.id,
          quantity: item.quantity,
        })),
      };

      // If a package deposit exists and only a package is in cart, use its total
      const packageDeposit = JSON.parse(
        localStorage.getItem('packageDeposit') || '{}'
      );
      if (
        packageDeposit.estimatedTotal &&
        roomSelections.length === 0 &&
        cartItems.length === 1 &&
        cartItems[0].type === 'package'
      ) {
        bookingData.total_amount = packageDeposit.estimatedTotal;
        bookingData.notes = bookingData.notes || packageDeposit.note || '';
      } else if (packageDeposit.note) {
        bookingData.notes = packageDeposit.note;
      }

      const res = await api.post('/bookings', bookingData);
      const bookingId = res.data.id;
      const orderId = res.data.order_id;

      if (paymentMethod === 'chapa') {
        const payRes = await api.post('/payment/initiate', {
          booking_id: bookingId,
          amount: grandTotal > 0 ? grandTotal : packageDeposit.estimatedTotal || 0,
          email: email,
          first_name: name.split(' ')[0],
          last_name: name.split(' ').slice(1).join(' '),
          phone: phone,
        });
        window.location.href = payRes.data.checkout_url;
      } else if (paymentMethod === 'bank' && receiptFile) {
        const formData = new FormData();
        formData.append('receipt', receiptFile);
        await api.post(`/bookings/${orderId}/receipt`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        clearCart();
        router.push(`/receipt/${orderId}`);
      } else {
        clearCart();
        router.push(`/receipt/${orderId}`);
      }

      localStorage.removeItem('packageDeposit');
    } catch (err) {
      setError(err.response?.data?.message || 'Checkout failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Head>
        <title>Checkout – IJA Resorts</title>
        <meta name="description" content="Complete your booking at IJA Resorts." />
      </Head>

      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-3xl font-bold text-blue-900 mb-6">Checkout</h1>

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800 mb-6">
            <strong>Cancellation Policy:</strong>
            <ul className="list-disc ml-4 mt-1">
              <li>Free cancellation up to 3 days before check‑in.</li>
              <li>25% penalty if cancelled after confirmation.</li>
              <li>No refund within 3 days of check‑in.</li>
            </ul>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 mb-6">
            <h2 className="text-xl font-semibold mb-4">Order Summary</h2>
            {roomSelections.map((room, idx) => (
              <div key={idx} className="flex justify-between border-b pb-2 mb-2">
                <div>
                  <p className="font-medium">
                    Room {room.roomTypeId} × {room.quantity}
                  </p>
                  <p className="text-sm text-gray-500">
                    {room.checkIn} → {room.checkOut} ({nights} night
                    {nights > 1 ? 's' : ''})
                  </p>
                  <p className="text-xs text-gray-500">
                    Guests: {room.guestNames?.join(', ') || 'N/A'}
                  </p>
                </div>
                <span>
                  {formatPrice(room.pricePerNight * nights * room.quantity)}
                </span>
              </div>
            ))}
            {cartItems.map((item) => (
              <div key={item.id} className="flex justify-between border-b pb-2 mb-2">
                <p>
                  {item.name} × {item.quantity}
                </p>
                <span>{formatPrice(item.price * item.quantity)}</span>
              </div>
            ))}
            <div className="flex justify-between font-bold text-lg mt-2">
              <span>Total</span>
              <span>{formatPrice(grandTotal)}</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-md p-6 space-y-4">
            <h2 className="text-xl font-semibold">Guest Details</h2>
            <input
              type="text"
              placeholder="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full border rounded-lg p-2"
            />
            <input
              type="tel"
              placeholder="Phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              className="w-full border rounded-lg p-2"
            />
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full border rounded-lg p-2"
            />

            <div>
              <label className="block mb-1 font-medium">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full border rounded-lg p-2"
              >
                <option value="chapa">Pay with Chapa (Online)</option>
                <option value="bank">Bank Transfer (Upload Receipt)</option>
              </select>
            </div>

            {paymentMethod === 'bank' && (
              <div>
                <label className="block mb-1 font-medium">Upload Receipt</label>
                <input
                  type="file"
                  onChange={(e) => setReceiptFile(e.target.files[0])}
                  required
                  className="w-full border rounded-lg p-2"
                />
              </div>
            )}

            {error && <p className="text-red-500 text-sm">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-900 text-white py-3 rounded-lg hover:bg-blue-800 disabled:opacity-50"
            >
              {loading ? 'Processing...' : `Pay ${formatPrice(grandTotal)}`}
            </button>
          </form>
        </div>
      </div>
    </>
  );
}