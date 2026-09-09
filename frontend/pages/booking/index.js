import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Image from 'next/image';
import { FiUsers, FiCalendar, FiCheckCircle, FiXCircle } from 'react-icons/fi';
import api from '../../lib/api';
import { getImageUrl } from '../../lib/utils';
import { useCurrency } from '../../lib/currency';

export default function DestinationRooms() {
  const router = useRouter();
  const { branchId, checkIn, checkOut } = router.query;

  const [roomTypes, setRoomTypes] = useState([]);
  const [branchName, setBranchName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [availabilities, setAvailabilities] = useState({});
  const [checkingAvailability, setCheckingAvailability] = useState(false);

  const { formatPrice } = useCurrency();

  useEffect(() => {
    if (!branchId) return;

    const fetchBranchAndRooms = async () => {
      try {
        setLoading(true);
        setError('');

        // Fetch branch name
        const branchRes = await api.get('/rooms/branches');
        const branch = branchRes.data.find(b => b.id == branchId);
        if (branch) setBranchName(branch.name);

        // Fetch room types for this branch
        const roomsRes = await api.get(`/rooms/branch/${branchId}`);
        setRoomTypes(roomsRes.data);
      } catch (err) {
        console.error('Failed to load rooms:', err);
        setError('Failed to load room types. Please try again later.');
      } finally {
        setLoading(false);
      }
    };

    fetchBranchAndRooms();
  }, [branchId]);

  // Check availability for all room types when dates are present
  useEffect(() => {
    if (!checkIn || !checkOut || roomTypes.length === 0) return;

    const checkAllAvailability = async () => {
      setCheckingAvailability(true);
      const results = {};
      await Promise.all(
        roomTypes.map(async (rt) => {
          try {
            const res = await api.get('/rooms/availability', {
              params: { room_type_id: rt.id, checkIn, checkOut }
            });
            results[rt.id] = res.data.available;
          } catch (err) {
            results[rt.id] = false; // assume full on error
          }
        })
      );
      setAvailabilities(results);
      setCheckingAvailability(false);
    };

    checkAllAvailability();
  }, [roomTypes, checkIn, checkOut]);

  const handleDateSearch = (e) => {
    e.preventDefault();
    const form = e.target;
    router.push({
      pathname: '/booking',
      query: {
        branchId,
        checkIn: form.checkIn.value,
        checkOut: form.checkOut.value
      }
    });
  };

  return (
    <>
      <Head>
        <title>
          {branchName ? `${branchName} – Rooms` : 'Select a Room'} – IJA Resorts
        </title>
        <meta
          name="description"
          content={`Browse room types and availability at ${branchName || 'our resort'}.`}
        />
      </Head>

      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl md:text-4xl font-bold text-brand-primary mb-2">
              {branchName || 'Our Resorts'} – Rooms
            </h1>
            <p className="text-gray-600">
              Compare room types, check availability, and select your perfect stay.
            </p>
          </div>

          {/* Date Search */}
          <form
            onSubmit={handleDateSearch}
            className="bg-white p-4 rounded-xl shadow mb-8 flex flex-wrap gap-4 items-end"
          >
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                <FiCalendar className="inline mr-1" />
                Check‑in
              </label>
              <input
                type="date"
                name="checkIn"
                defaultValue={checkIn || ''}
                required
                className="border rounded-lg p-2 focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                <FiCalendar className="inline mr-1" />
                Check‑out
              </label>
              <input
                type="date"
                name="checkOut"
                defaultValue={checkOut || ''}
                required
                className="border rounded-lg p-2 focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              />
            </div>
            <button
              type="submit"
              className="bg-brand-primary text-white px-6 py-2 rounded-lg hover:bg-brand-dark transition"
            >
              Check Availability
            </button>
          </form>

          {/* Content */}
          {loading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-brand-primary"></div>
            </div>
          ) : error ? (
            <div className="text-center py-12">
              <p className="text-red-500 text-lg">{error}</p>
              <button
                onClick={() => window.location.reload()}
                className="mt-4 bg-brand-primary text-white px-4 py-2 rounded-lg hover:bg-brand-dark"
              >
                Try Again
              </button>
            </div>
          ) : roomTypes.length === 0 ? (
            <p className="text-center text-gray-500 py-12">No room types available for this destination.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {roomTypes.map(rt => {
                const availability = availabilities[rt.id];
                const isAvailable = availability === true;
                const isFull = availability === false;
                const isChecking = availability === undefined;

                return (
                  <div
                    key={rt.id}
                    className="bg-white rounded-xl shadow-md overflow-hidden flex flex-col hover:shadow-lg transition-shadow"
                  >
                    {/* Image carousel (first image) */}
                    {rt.image_urls && rt.image_urls.length > 0 ? (
                      <div className="relative h-48">
                        <Image
                          src={getImageUrl(rt.image_urls[0])}
                          alt={rt.type_name}
                          fill
                          className="object-cover"
                          unoptimized
                        />
                      </div>
                    ) : (
                      <div className="h-48 bg-gray-200 flex items-center justify-center text-gray-400">
                        No Image
                      </div>
                    )}

                    <div className="p-4 flex flex-col flex-1">
                      <h3 className="font-semibold text-lg text-gray-800">{rt.type_name}</h3>
                      {rt.description && (
                        <p className="text-sm text-gray-500 mt-1 line-clamp-3">{rt.description}</p>
                      )}

                      {/* Capacity icons */}
                      <div className="flex flex-wrap gap-3 mt-3 text-sm text-gray-600">
                        <span className="flex items-center gap-1">
                          <FiUsers className="text-brand-primary" />
                          {rt.adult_capacity || 1} Adults
                        </span>
                        {rt.infant_capacity > 0 && (
                          <span className="flex items-center gap-1">
                            <FiUsers className="text-brand-light" />
                            {rt.infant_capacity} Infants
                          </span>
                        )}
                      </div>

                      {/* Price & availability */}
                      <div className="mt-3 flex justify-between items-end">
                        <span className="text-2xl font-bold text-brand-primary">
                          {formatPrice(rt.base_price)}
                          <span className="text-sm font-normal text-gray-500"> / {rt.billing_type}</span>
                        </span>
                        {checkIn && checkOut && (
                          <span
                            className={`flex items-center gap-1 text-sm font-medium ${
                              isChecking ? 'text-gray-500' : isAvailable ? 'text-green-600' : 'text-red-600'
                            }`}
                          >
                            {isChecking ? (
                              'Checking...'
                            ) : isAvailable ? (
                              <>
                                <FiCheckCircle /> Available
                              </>
                            ) : (
                              <>
                                <FiXCircle /> Full
                              </>
                            )}
                          </span>
                        )}
                      </div>

                      <a
                        href={`/booking/${rt.id}?checkIn=${checkIn || ''}&checkOut=${checkOut || ''}`}
                        className="mt-4 bg-brand-primary text-white text-center py-2 rounded-lg hover:bg-brand-dark transition"
                      >
                        View Details & Book
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}