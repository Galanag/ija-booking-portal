import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useCurrency } from '../lib/currency';

export default function Layout({ children }) {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { currency, toggleCurrency } = useCurrency();

  if (router.pathname.startsWith('/admin')) return <>{children}</>;

  return (
    <>
      <nav className="bg-brand-primary text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center">
              <Link href="/" className="text-2xl font-bold tracking-tight">
                IJA Resorts
              </Link>
            </div>

            {/* Desktop links */}
            <div className="hidden md:flex space-x-6 items-center">
              <Link href="/" className="hover:text-brand-gold transition">Home</Link>
              <Link href="/activities" className="hover:text-brand-gold transition">Activities</Link>
              <Link href="/food" className="hover:text-brand-gold transition">Food</Link>
              <Link href="/packages" className="hover:text-brand-gold transition">Packages</Link>
              <Link href="/my-bookings" className="hover:text-brand-gold transition">My Stays</Link>
              <Link href="/feedback" className="hover:text-brand-gold transition">Feedback</Link>
              <button
                onClick={toggleCurrency}
                className="bg-white text-brand-primary px-3 py-1 rounded text-sm font-medium hover:bg-brand-gold hover:text-black transition"
              >
                {currency}
              </button>
            </div>

            {/* Mobile menu button */}
            <div className="md:hidden">
              <button
                onClick={() => setMobileOpen(!mobileOpen)}
                className="inline-flex items-center justify-center p-2 rounded-md hover:bg-brand-dark focus:outline-none"
              >
                {mobileOpen ? (
                  <span className="text-2xl">&times;</span>
                ) : (
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* Mobile menu */}
          {mobileOpen && (
            <div className="md:hidden pb-4 space-y-2">
              <Link href="/" className="block py-2 px-3 rounded hover:bg-brand-dark" onClick={() => setMobileOpen(false)}>Home</Link>
              <Link href="/activities" className="block py-2 px-3 rounded hover:bg-brand-dark" onClick={() => setMobileOpen(false)}>Activities</Link>
              <Link href="/food" className="block py-2 px-3 rounded hover:bg-brand-dark" onClick={() => setMobileOpen(false)}>Food</Link>
              <Link href="/packages" className="block py-2 px-3 rounded hover:bg-brand-dark" onClick={() => setMobileOpen(false)}>Packages</Link>
              <Link href="/my-bookings" className="block py-2 px-3 rounded hover:bg-brand-dark" onClick={() => setMobileOpen(false)}>My Stays</Link>
              <Link href="/feedback" className="block py-2 px-3 rounded hover:bg-brand-dark" onClick={() => setMobileOpen(false)}>Feedback</Link>
              <button
                onClick={() => {
                  toggleCurrency();
                  setMobileOpen(false);
                }}
                className="block w-full text-left py-2 px-3 rounded hover:bg-brand-dark"
              >
                Currency: {currency}
              </button>
            </div>
          )}
        </div>
      </nav>
      <main className="min-h-screen bg-gray-50">{children}</main>
      <footer className="bg-slate-900 text-white py-6">
        <div className="max-w-7xl mx-auto px-4 text-center text-sm">
          © {new Date().getFullYear()} Ija Developer   – Luxury Eco‑Tourism
        </div>
      </footer>
    </>
  );
}