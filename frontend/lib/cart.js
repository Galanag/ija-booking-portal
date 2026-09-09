import { createContext, useContext, useState, useEffect } from 'react';
import api from './api';

const CartContext = createContext();

// Backend cart item <-> local cart item mapping helpers
function toServerItem(item) {
  return {
    product_type: item.type,                       // 'activity' | 'entrance' | 'package' | 'addon'
    product_id: String(item.id),
    quantity: item.quantity || 1,
    unit_price: item.price || 0,
    product_name: item.name || null,
  };
}

function toServerRoomItem(room) {
  return {
    product_type: 'room',
    product_id: String(room.roomTypeId),
    quantity: room.quantity || 1,
    unit_price: room.pricePerNight || 0,
    product_name: room.typeName || null,
    date_from: room.checkIn || null,
    date_to: room.checkOut || null,
    guest_names: room.guestNames || [],
    meta: { branchName: room.branchName || null, typeName: room.typeName || null },
  };
}

function fromServerItem(it) {
  if (it.product_type === 'room') {
    return {
      room: {
        roomTypeId: it.product_id,
        checkIn: it.date_from ? String(it.date_from).slice(0, 10) : null,
        checkOut: it.date_to ? String(it.date_to).slice(0, 10) : null,
        pricePerNight: Number(it.unit_price) || 0,
        quantity: it.quantity || 1,
        guestNames: it.guest_names || [],
        branchName: (it.meta && it.meta.branchName) || null,
        typeName: (it.meta && it.meta.typeName) || it.product_name || null,
      },
    };
  }
  return {
    item: {
      id: it.product_id,
      name: it.product_name || `Item #${it.product_id}`,
      price: Number(it.unit_price) || 0,
      quantity: it.quantity || 1,
      type: it.product_type,
    },
  };
}

function hasToken() {
  return typeof window !== 'undefined' && !!localStorage.getItem('token');
}

// Sync a guest (localStorage) cart to the server after login, then clear local copy
async function mergeGuestCartToServer(cartItems, roomSelections) {
  if (!hasToken()) return;
  const payload = [
    ...cartItems.filter(i => i.type).map(toServerItem),
    ...roomSelections.map(toServerRoomItem),
  ];
  if (payload.length === 0) return;
  try {
    await api.post('/cart/merge', { items: payload });
    localStorage.removeItem('cart');
  } catch (err) {
    console.error('Cart merge failed:', err);
  }
}

export function CartProvider({ children }) {
  const [cartItems, setCartItems] = useState([]);        // activities / entrance / package
  const [roomSelections, setRoomSelections] = useState([]); // room selections with full info
  const [serverSynced, setServerSynced] = useState(false); // becomes true once initial load finished

  // Initial load: logged-in users get the server cart (merging any guest cart);
  // guests fall back to localStorage.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (hasToken()) {
        // Merge any guest cart created before login
        try {
          const saved = localStorage.getItem('cart');
          if (saved) {
            const parsed = JSON.parse(saved);
            await mergeGuestCartToServer(parsed.items || [], parsed.rooms || []);
          }
        } catch { /* ignore malformed cart */ }

        try {
          const res = await api.get('/cart');
          if (!cancelled && Array.isArray(res.data)) {
            const items = [];
            const rooms = [];
            res.data.forEach((it) => {
              const mapped = fromServerItem(it);
              if (mapped.room) rooms.push(mapped.room);
              else items.push(mapped.item);
            });
            setCartItems(items);
            setRoomSelections(rooms);
            localStorage.removeItem('cart'); // server is the source of truth now
          }
        } catch (err) {
          console.error('Server cart load failed, falling back to local:', err);
          loadLocal();
        }
      } else {
        loadLocal();
      }
      if (!cancelled) setServerSynced(true);
    })();
    return () => { cancelled = true; };
  }, []);

  const loadLocal = () => {
    const saved = localStorage.getItem('cart');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setCartItems(parsed.items || []);
        setRoomSelections(parsed.rooms || []);
      } catch { /* ignore malformed cart */ }
    }
  };

  // Persist to localStorage ONLY for guests. For logged-in users the server cart
  // is the source of truth – writing locally would re-merge duplicates on next login.
  useEffect(() => {
    if (!serverSynced || hasToken()) return;
    localStorage.setItem('cart', JSON.stringify({ items: cartItems, rooms: roomSelections }));
  }, [cartItems, roomSelections, serverSynced]);

  // ---- Server sync helpers (fire-and-forget; local state remains source of truth for UI) ----
  const syncAddServerRoom = (room) => {
    if (hasToken()) {
      api.post('/cart', toServerRoomItem(room)).catch(err => console.error('Cart sync (room) failed:', err));
    }
  };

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
    if (hasToken()) {
      // Server merges duplicate product+date rows, so send the resulting quantity
      const currentQty = (cartItems.find(i => i.id === activity.id && i.type === 'activity')?.quantity || 0);
      api.post('/cart', toServerItem({ ...activity, quantity: currentQty + 1 }))
        .catch(err => console.error('Cart sync (add) failed:', err));
    }
  };

  const removeItem = (id) => {
    const removed = cartItems.find(item => item.id === id && item.type === 'activity');
    setCartItems(prev => prev.filter(item => !(item.id === id && item.type === 'activity')));
    if (hasToken() && removed) {
      api.get('/cart').then(res => {
        const serverItem = (res.data || []).find(i => i.product_type === 'activity' && i.product_id === String(id));
        if (serverItem) return api.delete(`/cart/${serverItem.id}`);
      }).catch(err => console.error('Cart sync (remove) failed:', err));
    }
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
    if (hasToken()) {
      api.get('/cart').then(res => {
        const serverItem = (res.data || []).find(i => i.product_type === 'activity' && i.product_id === String(id));
        if (serverItem) {
          return api.put(`/cart/${serverItem.id}`, { quantity: qty });
        }
      }).catch(err => console.error('Cart sync (qty) failed:', err));
    }
  };

  const addRoomSelection = (room) => {
    setRoomSelections(prev => [...prev, room]);
    syncAddServerRoom(room);
  };

  const removeRoomSelection = (index) => {
    const removed = roomSelections[index];
    setRoomSelections(prev => prev.filter((_, i) => i !== index));
    if (hasToken() && removed) {
      api.get('/cart').then(res => {
        const serverItem = (res.data || []).find(i =>
          i.product_type === 'room' &&
          i.product_id === String(removed.roomTypeId) &&
          (!removed.checkIn || (i.date_from && String(i.date_from).slice(0, 10) === String(removed.checkIn).slice(0, 10)))
        );
        if (serverItem) return api.delete(`/cart/${serverItem.id}`);
      }).catch(err => console.error('Cart sync (remove room) failed:', err));
    }
  };

  const updateRoomSelection = (index, updates) => {
    setRoomSelections(prev => prev.map((room, i) => i === index ? { ...room, ...updates } : room));
    // Room selections are added/removed at checkout boundaries; quantity/date edits
    // are synced on next add. (Phase 1 keeps this simple.)
  };

  const clearCart = () => {
    setCartItems([]);
    setRoomSelections([]);
    localStorage.removeItem('cart');
    if (hasToken()) {
      api.delete('/cart').catch(err => console.error('Cart sync (clear) failed:', err));
    }
  };

  const totalAmount = () => {
    let total = 0;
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