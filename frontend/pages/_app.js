import { useEffect } from 'react';
import '../styles/globals.css';
import Layout from '../components/Layout';
import { CartProvider } from '../lib/cart';
import { CurrencyProvider } from '../lib/currency';
import FloatingCart from '../components/FloatingCart';
import Head from 'next/head';

function MyApp({ Component, pageProps }) {
  // Unregister any stale service worker to avoid hydration mismatches
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister()));
    }
  }, []);

  return (
    <>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
      </Head>
      <CurrencyProvider>
        <CartProvider>
          <Layout>
            <Component {...pageProps} />
            <FloatingCart />
          </Layout>
        </CartProvider>
      </CurrencyProvider>
    </>
  );
}

export default MyApp;