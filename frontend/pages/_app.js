import '../styles/globals.css';
import Layout from '../components/Layout';
import { CartProvider } from '../lib/cart';
import { CurrencyProvider } from '../lib/currency';
import FloatingCart from '../components/FloatingCart';
import Head from 'next/head';

function MyApp({ Component, pageProps }) {
  return (
    <CurrencyProvider>
      <CartProvider>
        <Head>
          {/* Font Awesome 5 CDN for fa- classes */}
          <link
            rel="stylesheet"
            href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css"
          />
        </Head>
        <Layout>
          <Component {...pageProps} />
          <FloatingCart />
        </Layout>
      </CartProvider>
    </CurrencyProvider>
  );
}

export default MyApp;