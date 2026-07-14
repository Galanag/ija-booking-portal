import { createContext, useContext, useState, useEffect } from 'react';
import api from './api';

const CurrencyContext = createContext();

export function CurrencyProvider({ children }) {
  const [currency, setCurrency] = useState('ETB');
  const [rate, setRate] = useState(55);

  useEffect(() => {
    api.get('/admin/settings')
      .then(res => setRate(res.data.usd_exchange_rate || 55))
      .catch(() => setRate(55));
  }, []);

  const toggleCurrency = () => {
    setCurrency(prev => (prev === 'ETB' ? 'USD' : 'ETB'));
  };

  const formatPrice = (priceETB) => {
    const num = Number(priceETB);
    if (isNaN(num)) return currency === 'USD' ? '$0.00' : 'ETB 0.00';
    if (currency === 'USD') {
      const usd = num / rate;
      return `$${usd.toFixed(2)}`;
    }
    return `ETB ${num.toFixed(2)}`;
  };

  return (
    <CurrencyContext.Provider value={{ currency, toggleCurrency, formatPrice }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  return useContext(CurrencyContext);
}