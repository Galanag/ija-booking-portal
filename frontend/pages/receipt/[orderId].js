import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import api from '../../lib/api';
import { useCurrency } from '../../lib/currency';
import { getImageUrl } from '../../lib/utils';

export default function ReceiptPage() {
  const router = useRouter();
  const { orderId } = router.query;
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const { formatPrice } = useCurrency();

  useEffect(() => {
    if (!orderId) return;
    api.get(`/bookings/receipt/${orderId}`)
      .then(res => setBooking(res.data))
      .catch(() => alert('Booking not found'))
      .finally(() => setLoading(false));
  }, [orderId]);

  const handlePrint = () => window.print();

  if (loading) return <div className="p-10 text-center">Loading...</div>;
  if (!booking) return <div className="p-10 text-center text-red-500">Booking not found</div>;

  return (
    <>
      <Head>
        <title>Receipt – {booking.order_id} – IJA Resorts</title>
        <meta name="description" content={`Booking receipt for order ${booking.order_id}.`} />
      </Head>

      <div className="min-h-screen bg-gray-100 p-6 print:bg-white">
        <div className="max-w-4xl mx-auto bg-white p-8 rounded-xl shadow-md print:shadow-none print:border-0" id="receipt">
          {/* Header */}
          <div className="text-center mb-6 border-b pb-4">
            <h1 className="text-3xl font-bold text-brand-primary">IJA Luxury Resorts</h1>
            <p className="text-gray-500">Booking Receipt</p>
          </div>

          {/* Order ID & Status */}
          <div className="flex justify-between items-center mb-6 bg-gray-50 p-4 rounded-lg">
            <div>
              <p className="text-sm text-gray-500">Order ID</p>
              <p className="font-bold text-lg">{booking.order_id}</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-500">Status</p>
              <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                booking.status === 'confirmed' ? 'bg-green-100 text-green-800' :
                booking.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                'bg-red-100 text-red-800'
              }`}>
                {booking.status}
              </span>
            </div>
          </div>

          {/* Customer & Branch Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div>
              <h3 className="font-semibold text-gray-700 mb-2">Guest Information</h3>
              <p className="text-gray-600">{booking.customer_name}</p>
              <p className="text-gray-600">{booking.customer_phone}</p>
              <p className="text-gray-600">{booking.customer_email}</p>
            </div>
            <div>
              <h3 className="font-semibold text-gray-700 mb-2">Resort / Branch</h3>
              <p className="text-gray-600 font-medium">{booking.branch_name}</p>
              <p className="text-gray-500 text-sm">{booking.branch_location}</p>
              <p className="text-gray-500 text-sm">{booking.branch_phone}</p>
            </div>
          </div>

          {/* Room Details */}
          {booking.type_name && booking.type_name !== 'Entrance / Activity Only' ? (
            <div className="mb-6 border p-4 rounded-lg">
              <h3 className="font-semibold text-gray-700 mb-2">Room Details</h3>
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-medium text-lg">{booking.type_name}</p>
                  <p className="text-sm text-gray-500">
                    {booking.billing_type} · {formatPrice(booking.base_price)}/night
                  </p>
                  <p className="text-sm text-gray-500">
                    Check‑in: {new Date(booking.check_in).toLocaleDateString()} · Check‑out: {new Date(booking.check_out).toLocaleDateString()}
                  </p>
                  <p className="text-sm text-gray-500">
                    {booking.number_of_rooms} room{booking.number_of_rooms > 1 ? 's' : ''}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-lg">{formatPrice(booking.total_amount)}</p>
                  <p className="text-xs text-gray-500">Total (incl. activities)</p>
                </div>
              </div>

              {/* Guest Names */}
              {booking.guest_details && booking.guest_details.length > 0 && (
                <div className="mt-3">
                  <h4 className="text-sm font-medium text-gray-600 mb-1">Guests</h4>
                  <ul className="list-disc list-inside text-sm text-gray-600">
                    {booking.guest_details.map((name, idx) => (
                      <li key={idx}>{name}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="mb-6 border p-4 rounded-lg">
              <h3 className="font-semibold text-gray-700 mb-2">Booking Type</h3>
              <p className="text-gray-600">Entrance / Activity Only – No room reserved.</p>
            </div>
          )}

          {/* Activities */}
          {booking.activities && booking.activities.length > 0 && (
            <div className="mb-6 border p-4 rounded-lg">
              <h3 className="font-semibold text-gray-700 mb-2">Activities</h3>
              <ul className="space-y-2">
                {booking.activities.map(act => (
                  <li key={act.id} className="flex justify-between text-sm">
                    <span>{act.activity_name} × {act.quantity}</span>
                    <span className="font-medium">{formatPrice(act.price * act.quantity)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Package Note */}
          {booking.notes && (
            <div className="mb-6 border p-4 rounded-lg bg-amber-50">
              <h3 className="font-semibold text-gray-700 mb-2">Special Requests / Package Notes</h3>
              <p className="text-gray-600 text-sm">{booking.notes}</p>
            </div>
          )}

          {/* Payment Info */}
<div className="border-t pt-4 mb-6">
  <div className="flex justify-between items-center mb-3">
    <div>
      <p className="text-sm text-gray-500">Payment Method</p>
      <p className="font-medium">{booking.booking_type === 'bank' ? 'Bank Transfer' : 'Online (Chapa)'}</p>
    </div>
    <div>
      <p className="text-sm text-gray-500">Payment Status</p>
      <p className="font-medium capitalize">{booking.payment_status}</p>
    </div>
  </div>

  {booking.payment && (
    <div className="flex justify-between mb-2">
      <span className="font-medium">Transaction Ref:</span>
      <span>{booking.payment.tx_ref}</span>
    </div>
  )}

  {booking.receipt_url && (
    <div className="mt-2">
      <p className="font-medium text-sm mb-1">Uploaded Receipt:</p>
      <img src={getImageUrl(booking.receipt_url)} alt="Receipt" className="max-h-48 rounded border" />
    </div>
  )}
</div>

          {/* Total */}
          <div className="text-center border-t pt-4 mb-4">
            <p className="text-lg font-bold text-brand-primary">
              Total Amount: {formatPrice(booking.total_amount)}
            </p>
            {booking.cancellation_pin && (
              <p className="text-sm text-gray-500 mt-1">
                Cancellation PIN: <span className="font-mono font-bold">{booking.cancellation_pin}</span>
              </p>
            )}
          </div>

          <p className="text-xs text-gray-400 text-center mb-4 print:text-black">
            Thank you for choosing IJA Resorts. Please keep this receipt for your records.
          </p>

          {/* Buttons */}
          <div className="flex gap-4 print:hidden">
            <button onClick={handlePrint} className="flex-1 bg-brand-primary text-white py-2 rounded-lg hover:bg-brand-dark transition">
              Print Receipt
            </button>
            <Link href="/my-bookings" className="flex-1 text-center bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300">
              Back to My Bookings
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}