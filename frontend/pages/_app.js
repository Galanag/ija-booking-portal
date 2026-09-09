import { useEffect } from 'react';
import '../styles/globals.css';
import Layout from '../components/Layout';
import { CartProvider } from '../lib/cart';
import { CurrencyProvider } from '../lib/currency';
import FloatingCart from '../components/FloatingCart';
import Head from 'next/head';

function MyApp({ Component, pageProps }) {
  // Register PWA service worker (client-side only)
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch((err) => {
        console.error('SW registration failed:', err);
      });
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