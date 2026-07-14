import { useState } from 'react';
import { useRouter } from 'next/router';
import { useCart } from '../lib/cart';
import { useCurrency } from '../lib/currency';

export default function FloatingCart() {
  const {
    cartItems,
    roomSelections,
    removeItem,
    updateQuantity,
    removeRoomSelection,
    totalAmount,
  } = useCart();
  const { formatPrice } = useCurrency();
  const [open, setOpen] = useState(false);
  const router = useRouter();

  const itemCount = roomSelections.length + cartItems.length;

  if (router.pathname.startsWith('/admin')) return null;

  return (
    <>
      {/* Floating icon */}
      <div className="fixed bottom-6 right-6 z-50">
        <button
          onClick={() => setOpen(!open)}
          className="bg-blue-900 text-white p-4 rounded-full shadow-lg hover:bg-blue-800 relative"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z" />
          </svg>
          {itemCount > 0 && (
            <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center">
              {itemCount}
            </span>
          )}
        </button>
      </div>

      {/* Cart sidebar */}
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black bg-opacity-30" onClick={() => setOpen(false)}></div>
          <div className="relative w-full max-w-md bg-white h-full shadow-xl p-6 overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-blue-900">Your Cart</h2>
              <button onClick={() => setOpen(false)} className="text-gray-500 hover:text-gray-800 text-2xl">&times;</button>
            </div>

            {roomSelections.length === 0 && cartItems.length === 0 && (
              <p className="text-gray-500">Your cart is empty.</p>
            )}

            {/* Room selections */}
            {roomSelections.map((room, idx) => (
              <div key={idx} className="bg-blue-50 p-3 rounded-lg mb-4">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-semibold">Room #{room.roomTypeId} x {room.quantity}</p>
                    <p className="text-sm">
                      {room.checkIn} → {room.checkOut}
                    </p>
                    {room.guestNames?.length > 0 && (
                      <p className="text-xs text-gray-500">Guests: {room.guestNames.join(', ')}</p>
                    )}
                  </div>
                  <button
                    onClick={() => removeRoomSelection(idx)}
                    className="text-red-500 text-xs underline"
                  >
                    Remove
                  </button>
                </div>
                <p className="text-sm font-bold mt-1">
                  {formatPrice(
                    room.pricePerNight *
                      Math.ceil(
                        (new Date(room.checkOut) - new Date(room.checkIn)) / (1000 * 60 * 60 * 24)
                      ) *
                      room.quantity
                  )}
                </p>
              </div>
            ))}

            {/* Activities (including food items added from food page? No, food is separate local cart) 
                Only activities from global cart here. */}
            {cartItems.map(item => (
              <div key={item.id} className="flex justify-between items-center border-b py-2">
                <div>
                  <p className="font-medium">{item.name}</p>
                  <div className="flex items-center gap-2 text-sm">
                    <button
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      className="bg-gray-200 px-2 rounded"
                    >
                      −
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      className="bg-gray-200 px-2 rounded"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{formatPrice(item.price * item.quantity)}</p>
                  <button onClick={() => removeItem(item.id)} className="text-red-500 text-xs">Remove</button>
                </div>
              </div>
            ))}

            {/* Total and checkout */}
            {itemCount > 0 && (
              <div className="mt-6 pt-4 border-t">
                <div className="flex justify-between text-lg font-bold mb-4">
                  <span>Total:</span>
                  <span>{formatPrice(totalAmount())}</span>
                </div>
                <button
                  onClick={() => {
                    setOpen(false);
                    router.push('/checkout');
                  }}
                  className="w-full bg-blue-900 text-white py-2 rounded-lg hover:bg-blue-800"
                >
                  Proceed to Checkout
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}