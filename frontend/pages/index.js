import Head from 'next/head';
import Image from 'next/image';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import api from '../lib/api';
import { useCurrency } from '../lib/currency';
import { getImageUrl } from '../lib/utils';
import { FaStar, FaMapMarkerAlt, FaUsers, FaHotel, FaAward } from 'react-icons/fa';
import { useCart } from '../lib/cart';

export default function Home() {
  const router = useRouter();
  const [branches, setBranches] = useState([]);
  const [testimonials, setTestimonials] = useState([]);

  // Search states
  const [selectedSearchBranch, setSelectedSearchBranch] = useState('');
  const [searchCheckIn, setSearchCheckIn] = useState('');
  const [searchCheckOut, setSearchCheckOut] = useState('');

  // Carousel ref and scroll state
  const scrollContainerRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const { addActivity } = useCart();   // ✅ cart hook

  useEffect(() => {
    api.get('/rooms/branches')
      .then(res => setBranches(res.data))
      .catch(err => console.error('Failed to load branches', err));

    api.get('/feedback/public')
      .then(res => setTestimonials(res.data))
      .catch(() => {});
  }, []);

  // Check scroll capabilities
  const checkScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 0);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 10);
  };

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    checkScroll();
    el.addEventListener('scroll', checkScroll, { passive: true });
    return () => el.removeEventListener('scroll', checkScroll);
  }, [branches]);

  const scroll = (direction) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const scrollAmount = 320;
    el.scrollBy({ left: direction === 'left' ? -scrollAmount : scrollAmount, behavior: 'smooth' });
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (selectedSearchBranch && searchCheckIn && searchCheckOut) {
      router.push(`/booking/${selectedSearchBranch}?checkIn=${searchCheckIn}&checkOut=${searchCheckOut}`);
    }
  };

  // ✅ Entrance‑only booking helper
  const addEntranceOnly = (branch) => {
    const entranceActivity = {
      id: `entrance-${branch.id}`,
      name: `Entrance Fee - ${branch.name}`,
      price: branch.entrance_fee || 500,   // use branch entrance_fee if exists, else 500 ETB
      quantity: 1,
      type: 'entrance',
    };
    addActivity(entranceActivity);
    router.push('/checkout');
  };

  return (
    <>
      <Head>
        <title>IJA Luxury Resorts – Ethiopia Eco‑Tourism</title>
        <meta name="description" content="Book luxury eco‑lodges at Wanchi‑Dandi, Langano, Wabe Shabale, and Boku. UNWTO award‑winning village." />
        <meta property="og:title" content="IJA Luxury Resorts" />
        <meta property="og:image" content="/logo.png" />
      </Head>

      {/* Hero with animated background */}
      <div className="relative overflow-hidden bg-gradient-to-br from-brand-dark via-black to-brand-primary text-white py-24">
        {/* Animated stars */}
        <div className="absolute inset-0 opacity-30">
          <div className="stars absolute inset-0" />
        </div>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-brand-light/10 via-transparent to-transparent" />

        <div className="relative z-10 max-w-6xl mx-auto px-4 text-center">
          <h1 className="text-5xl md:text-6xl font-extrabold mb-4">
            Discover Ethiopia's <span className="text-brand-gold">Natural Wonders</span>
          </h1>
          <p className="text-xl text-gray-200 max-w-2xl mx-auto mb-8">
            Award‑winning eco‑tourism at Wanchi‑Dandi, Langano, Wabe Shabale, and Boku.
          </p>

          {/* Search Form */}
          <form onSubmit={handleSearch} className="mt-8 flex flex-col md:flex-row gap-4 justify-center items-center">
            <select
              value={selectedSearchBranch}
              onChange={(e) => setSelectedSearchBranch(e.target.value)}
              className="px-4 py-3 rounded-lg text-gray-700 w-full md:w-auto"
              required
            >
              <option value="">All Destinations</option>
              {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <input
              type="date"
              value={searchCheckIn}
              onChange={(e) => setSearchCheckIn(e.target.value)}
              className="px-4 py-3 rounded-lg text-gray-700 w-full md:w-auto"
              required
            />
            <input
              type="date"
              value={searchCheckOut}
              onChange={(e) => setSearchCheckOut(e.target.value)}
              className="px-4 py-3 rounded-lg text-gray-700 w-full md:w-auto"
              required
            />
            <button
              type="submit"
              className="bg-brand-gold text-black px-8 py-3 rounded-full font-bold hover:bg-yellow-500 transition w-full md:w-auto"
            >
              Find Rooms
            </button>
          </form>

          <div className="flex justify-center space-x-4 mt-6">
            <a href="#destinations" className="bg-brand-gold text-black px-8 py-3 rounded-full font-bold hover:bg-yellow-500 transition">
              Explore Destinations
            </a>
          </div>
        </div>
      </div>

      {/* Destinations Carousel */}
      <div id="destinations" className="max-w-7xl mx-auto px-4 py-16">
        <h2 className="text-3xl font-bold text-gray-800 mb-10 text-center">Our Destinations</h2>

        {branches.length > 0 ? (
          <div className="relative">
            <button
              onClick={() => scroll('left')}
              disabled={!canScrollLeft}
              className={`absolute -left-4 top-1/2 -translate-y-1/2 z-10 bg-white/80 hover:bg-white shadow-lg rounded-full p-2 transition ${
                !canScrollLeft ? 'opacity-40 cursor-not-allowed' : 'hover:scale-105'
              }`}
              aria-label="Scroll left"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-brand-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>

            <div
              ref={scrollContainerRef}
              className="flex overflow-x-auto gap-6 pb-4 snap-x snap-mandatory scrollbar-hide"
              style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
            >
              {branches.map(branch => (
                <div key={branch.id} className="snap-center flex-shrink-0 w-72 bg-white rounded-xl shadow-md overflow-hidden transition-transform hover:-translate-y-1">
                  {branch.image_url ? (
                    <div className="relative h-48">
                      <Image
                        src={getImageUrl(branch.image_url)}
                        alt={branch.name}
                        fill
                        className="object-cover"
                        unoptimized
                      />
                    </div>
                  ) : (
                    <div className="h-48 bg-gray-200 flex items-center justify-center text-gray-400">
                      <FaHotel className="text-4xl" />
                    </div>
                  )}
                  <div className="p-5">
                    <h3 className="text-xl font-bold text-brand-primary mb-1">{branch.name}</h3>
                    <p className="text-gray-500 text-sm mb-2 flex items-center gap-1">
                      <FaMapMarkerAlt className="text-brand-gold" /> {branch.location}
                    </p>
                    <p className="text-gray-600 text-sm leading-relaxed line-clamp-3">{branch.description}</p>
                    <div className="mt-4 flex gap-2">
                      <a
                        href={`/booking/${branch.id}`}
                        className="flex-1 text-center bg-brand-primary text-white px-3 py-2 rounded-lg text-sm hover:bg-brand-dark transition"
                      >
                        Book Now
                      </a>
                      <a
                        href={`/activities/${branch.id}`}
                        className="flex-1 text-center bg-brand-light text-black px-3 py-2 rounded-lg text-sm hover:bg-green-600 transition"
                      >
                        Activities
                      </a>
                      <button
                        onClick={() => addEntranceOnly(branch)}
                        className="flex-1 text-center bg-amber-500 text-black px-3 py-2 rounded-lg text-sm hover:bg-amber-400 transition"
                      >
                        Entrance Only
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={() => scroll('right')}
              disabled={!canScrollRight}
              className={`absolute -right-4 top-1/2 -translate-y-1/2 z-10 bg-white/80 hover:bg-white shadow-lg rounded-full p-2 transition ${
                !canScrollRight ? 'opacity-40 cursor-not-allowed' : 'hover:scale-105'
              }`}
              aria-label="Scroll right"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-brand-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        ) : (
          <p className="text-center text-gray-500">Loading destinations...</p>
        )}
      </div>

      {/* Testimonials */}
      {testimonials.length > 0 && (
        <div className="bg-gray-100 py-16">
          <div className="max-w-6xl mx-auto px-4">
            <h2 className="text-3xl font-bold text-gray-800 mb-8 text-center">What Our Guests Say</h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {testimonials.map(t => (
                <div key={t.id} className="bg-white p-6 rounded-xl shadow">
                  <div className="text-brand-gold mb-2 flex">
                    {[...Array(t.rating)].map((_, i) => <FaStar key={i} />)}
                    {[...Array(5 - t.rating)].map((_, i) => <FaStar key={i + t.rating} className="text-gray-300" />)}
                  </div>
                  <p className="text-gray-600">{t.comment}</p>
                  <p className="text-sm font-semibold mt-2">— {t.customer_name}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Statistics */}
      <div className="bg-white py-16">
        <div className="max-w-6xl mx-auto px-4 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          <div className="flex flex-col items-center">
            <FaMapMarkerAlt className="text-4xl text-brand-primary mb-2" />
            <p className="text-4xl font-bold text-brand-primary">{branches.length}</p>
            <p className="text-gray-600">Destinations</p>
          </div>
          <div className="flex flex-col items-center">
            <FaHotel className="text-4xl text-brand-primary mb-2" />
            <p className="text-4xl font-bold text-brand-primary">50+</p>
            <p className="text-gray-600">Luxury Rooms</p>
          </div>
          <div className="flex flex-col items-center">
            <FaUsers className="text-4xl text-brand-primary mb-2" />
            <p className="text-4xl font-bold text-brand-primary">10k+</p>
            <p className="text-gray-600">Happy Guests</p>
          </div>
          <div className="flex flex-col items-center">
            <FaAward className="text-4xl text-brand-primary mb-2" />
            <p className="text-4xl font-bold text-brand-primary">UNWTO</p>
            <p className="text-gray-600">Award 2021</p>
          </div>
        </div>
      </div>

      {/* Hide scrollbar */}
      <style jsx>{`
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
        .stars {
          background: transparent url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><circle cx="50" cy="50" r="1" fill="white" opacity="0.5"/><circle cx="20" cy="80" r="0.5" fill="white" opacity="0.7"/><circle cx="80" cy="20" r="0.8" fill="white" opacity="0.6"/><circle cx="10" cy="40" r="0.4" fill="white" opacity="0.4"/><circle cx="90" cy="70" r="0.6" fill="white" opacity="0.5"/></svg>') repeat;
          animation: moveStars 200s linear infinite;
        }
        @keyframes moveStars {
          0% { background-position: 0 0; }
          100% { background-position: 1000px 500px; }
        }
      `}</style>
    </>
  );
}
