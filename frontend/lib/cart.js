import { createContext, useContext, useState, useEffect } from 'react';

const CartContext = createContext();

export function CartProvider({ children }) {
  const [cartItems, setCartItems] = useState([]);        // activities
  const [roomSelections, setRoomSelections] = useState([]); // [{ roomTypeId, checkIn, checkOut, pricePerNight, quantity, guestNames }]

  useEffect(() => {
    const saved = localStorage.getItem('cart');
    if (saved) {
      const parsed = JSON.parse(saved);
      setCartItems(parsed.items || []);
      setRoomSelections(parsed.rooms || []);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('cart', JSON.stringify({ items: cartItems, rooms: roomSelections }));
  }, [cartItems, roomSelections]);

  const addActivity = (activity) => {
    setCartItems(prev => {
      const existing = prev.find(item => item.id === activity.id && item.type === 'activity');
      if (existing) {
        return prev.map(item =>
          item.id === activity.id && item.type === 'activity'
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { ...activity, type: 'activity', quantity: 1 }];
    });
  };

  const removeItem = (id) => {
    setCartItems(prev => prev.filter(item => !(item.id === id && item.type === 'activity')));
  };

  const updateQuantity = (id, qty) => {
    if (qty <= 0) {
      removeItem(id);
      return;
    }
    setCartItems(prev =>
      prev.map(item =>
        item.id === id && item.type === 'activity' ? { ...item, quantity: qty } : item
      )
    );
  };

  const addRoomSelection = (room) => {
    // room: { roomTypeId, checkIn, checkOut, pricePerNight, quantity, guestNames }
    setRoomSelections(prev => [...prev, room]);
  };

  const removeRoomSelection = (index) => {
    setRoomSelections(prev => prev.filter((_, i) => i !== index));
  };

  const updateRoomSelection = (index, updates) => {
    setRoomSelections(prev => prev.map((room, i) => i === index ? { ...room, ...updates } : room));
  };

  const clearCart = () => {
    setCartItems([]);
    setRoomSelections([]);
    localStorage.removeItem('cart');
  };

  const totalAmount = () => {
    let total = 0;
    // room totals
    for (const room of roomSelections) {
      const nights = Math.ceil((new Date(room.checkOut) - new Date(room.checkIn)) / (1000 * 60 * 60 * 24));
      total += room.pricePerNight * nights * room.quantity;
    }
    total += cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    return total;
  };

  return (
    <CartContext.Provider
      value={{
        cartItems,
        roomSelections,
        addActivity,
        removeItem,
        updateQuantity,
        addRoomSelection,
        removeRoomSelection,
        updateRoomSelection,
        clearCart,
        totalAmount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}