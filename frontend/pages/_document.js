import { Html, Head, Main, NextScript } from 'next/document';

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <meta name="description" content="IJA Resorts – Luxury eco-tourism and booking for Wanchi-Dandi, Langano, Wabe Shabale, and Boku." />
        <meta name="theme-color" content="#18783b" />
        {/* <meta name="viewport" content="width=device-width, initial-scale=1" /> */}

        {/* PWA */}
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />

        {/* Open Graph */}
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="IJA Resorts" />
        <meta property="og:title" content="IJA Resorts – Luxury Eco-Tourism" />
        <meta property="og:description" content="Book luxury eco-lodges across Ethiopia's most beautiful destinations." />

        {/* Fonts & icons */}
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css"
          crossOrigin="anonymous"
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </Head>
      <body>
        <Main />
        <NextScript />

        {/* Chatbot widget */}
        <script
          src="/chatbot.js"
          data-website-id="1"
          data-api-url="http://localhost:4000/api/chatbot"
          data-position="bottom-right"
          data-auto-open="true"
          defer
        />
      </body>
    </Html>
  );
}
