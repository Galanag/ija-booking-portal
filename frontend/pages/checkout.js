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

  // ---- Promo code state (Phase 1) ----
  const [promoInput, setPromoInput] = useState('');
  const [promoApplied, setPromoApplied] = useState(null); // { code, discountAmount }
  const [promoError, setPromoError] = useState('');
  const [promoChecking, setPromoChecking] = useState(false);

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
  const discountAmount = promoApplied ? promoApplied.discountAmount : 0;
  const finalTotal = Math.max(0, grandTotal - discountAmount);

  // Validate & apply a promo code against the current cart total
  const applyPromo = async () => {
    const code = promoInput.trim();
    if (!code) return;
    setPromoChecking(true);
    setPromoError('');
    try {
      const res = await api.get('/promo/validate', {
        params: { code, cartTotal: grandTotal },
      });
      if (res.data.valid) {
        setPromoApplied({ code: res.data.code, discountAmount: Number(res.data.discountAmount) });
      } else {
        setPromoApplied(null);
        setPromoError(res.data.message || 'Invalid promo code');
      }
    } catch (err) {
      setPromoApplied(null);
      setPromoError(err.response?.data?.message || 'Failed to validate promo code');
    } finally {
      setPromoChecking(false);
    }
  };

  const removePromo = () => {
    setPromoApplied(null);
    setPromoError('');
    setPromoInput('');
  };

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

    // Block checkout if no room/entrance/package is present
    const hasRealRooms = roomSelections.length > 0;
    const hasEntranceOrPackage = cartItems.some(item =>
      item.type === 'entrance' || item.type === 'package' ||
      (typeof item.id === 'string' && (item.id.startsWith('entrance-') || item.id.startsWith('pkg-')))
    );
    if (!hasRealRooms && !hasEntranceOrPackage) {
      setError('Please add a room or an entrance fee before checking out.');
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
        promoCode: promoApplied ? promoApplied.code : undefined,
        rooms: roomsPayload,
        activities: cartItems.map((item) => ({
          id: item.id,
          quantity: item.quantity,
        })),
      };

      // Read package deposit / note if any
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
      // The backend re-validates the promo and returns the authoritative total
      const backendTotal = Number(res.data.total_amount) || finalTotal;

      if (paymentMethod === 'chapa') {
        const payRes = await api.post('/payment/initiate', {
          booking_id: bookingId,
          amount: backendTotal > 0 ? backendTotal : packageDeposit.estimatedTotal || 0,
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

            {roomSelections.length === 0 && cartItems.length === 0 && (
              <p className="text-gray-500">Your cart is empty.</p>
            )}

            {/* Room line items */}
            {roomSelections.map((room, idx) => {
              const roomNights = Math.max(1, Math.ceil(
                (new Date(room.checkOut) - new Date(room.checkIn)) / (1000 * 60 * 60 * 24)
              ));
              return (
                <div key={idx} className="flex justify-between border-b pb-2 mb-2">
                  <div>
                    <p className="font-medium">
                      {room.branchName || 'Resort'} – {room.typeName || 'Room'} × {room.quantity}
                    </p>
                    <p className="text-sm text-gray-500">
                      {room.checkIn} → {room.checkOut} ({roomNights} night{roomNights > 1 ? 's' : ''})
                    </p>
                    <p className="text-xs text-gray-500">
                      {formatPrice(room.pricePerNight)} / night × {roomNights} × {room.quantity}
                    </p>
                    {room.guestNames?.length > 0 && (
                      <p className="text-xs text-gray-500">
                        Guests: {room.guestNames.join(', ')}
                      </p>
                    )}
                  </div>
                  <span className="font-medium whitespace-nowrap">
                    {formatPrice(room.pricePerNight * roomNights * room.quantity)}
                  </span>
                </div>
              );
            })}

            {/* Activity / entrance / package line items */}
            {cartItems.map((item) => (
              <div key={`${item.type}-${item.id}`} className="flex justify-between border-b pb-2 mb-2">
                <div>
                  <p className="font-medium">
                    {item.name} <span className="text-xs uppercase text-gray-400">({item.type})</span> × {item.quantity}
                  </p>
                  <p className="text-xs text-gray-500">{formatPrice(item.price)} each</p>
                </div>
                <span className="font-medium whitespace-nowrap">
                  {formatPrice(item.price * item.quantity)}
                </span>
              </div>
            ))}

            {/* Totals */}
            <div className="flex justify-between text-sm mt-3">
              <span>Subtotal</span>
              <span>{formatPrice(grandTotal)}</span>
            </div>
            {discountAmount > 0 && promoApplied && (
              <div className="flex justify-between text-sm text-green-700">
                <span>Promo discount ({promoApplied.code})</span>
                <span>−{formatPrice(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-lg mt-2">
              <span>Total</span>
              <span>{formatPrice(finalTotal)}</span>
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

            {/* Promo code (Phase 1) */}
            <div>
              <label className="block mb-1 font-medium">Promo Code</label>
              {promoApplied ? (
                <div className="flex items-center gap-2">
                  <span className="flex-1 bg-green-50 border border-green-200 rounded-lg p-2 text-green-800 text-sm">
                    ✓ {promoApplied.code} applied (−{formatPrice(promoApplied.discountAmount)})
                  </span>
                  <button
                    type="button"
                    onClick={removePromo}
                    className="text-red-500 text-sm hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Enter promo code"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    className="flex-1 border rounded-lg p-2"
                  />
                  <button
                    type="button"
                    onClick={applyPromo}
                    disabled={promoChecking || !promoInput.trim()}
                    className="bg-blue-900 text-white px-4 py-2 rounded-lg hover:bg-blue-800 disabled:opacity-50 text-sm"
                  >
                    {promoChecking ? 'Checking…' : 'Apply'}
                  </button>
                </div>
              )}
              {promoError && <p className="text-red-500 text-xs mt-1">{promoError}</p>}
            </div>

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
              {loading ? 'Processing...' : `Pay ${formatPrice(finalTotal)}`}
            </button>
          </form>
        </div>
      </div>
    </>
  );
}