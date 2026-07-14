import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';

export default function PaymentSuccess() {
  const router = useRouter();
  const { tx_ref } = router.query;
  const [orderId, setOrderId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!tx_ref) return;

    api.get(`/payment/verify?tx_ref=${tx_ref}`)
      .then(res => {
        const oid = res.data.order_id;
        if (oid) {
          setOrderId(oid);
          // Redirect to receipt page after 3 seconds
          setTimeout(() => {
            router.push(`/receipt/${oid}`);
          }, 3000);
        } else {
          setError('Could not retrieve booking details.');
        }
      })
      .catch(err => {
        setError('Payment verification failed. Please contact support.');
        console.error(err);
      });
  }, [tx_ref]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white p-8 rounded-xl shadow-md text-center max-w-md">
        {error ? (
          <>
            <h2 className="text-2xl font-bold text-red-600 mb-4">Oops!</h2>
            <p className="text-gray-700">{error}</p>
            <button
              onClick={() => router.push('/')}
              className="mt-6 bg-blue-900 text-white px-6 py-2 rounded-lg"
            >
              Back to Home
            </button>
          </>
        ) : (
          <>
            <h2 className="text-2xl font-bold text-green-600 mb-4">Payment Successful!</h2>
            <p className="text-gray-700 mb-4">
              {orderId
                ? `Redirecting to your receipt (Order ID: ${orderId})…`
                : 'Redirecting to your receipt…'}
            </p>
            {orderId && (
              <button
                onClick={() => router.push(`/receipt/${orderId}`)}
                className="bg-blue-900 text-white px-6 py-2 rounded-lg hover:bg-blue-800"
              >
                View Receipt Now
              </button>
            )}
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-900 mx-auto mt-4"></div>
          </>
        )}
      </div>
    </div>
  );
}