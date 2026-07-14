import { useRouter } from 'next/router';
import { useState, useEffect } from 'react';
import Head from 'next/head';
import api from '../../lib/api';
import { useCart } from '../../lib/cart';
import { useCurrency } from '../../lib/currency';
import { getImageUrl } from '../../lib/utils';

export default function BookingPage() {
  const router = useRouter();
  const { roomTypeId } = router.query;

  const { addRoomSelection, addActivity } = useCart();
  const { formatPrice } = useCurrency();

  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [availability, setAvailability] = useState(null);
  const [availabilityDetails, setAvailabilityDetails] = useState([]);
  const [loadingAvail, setLoadingAvail] = useState(false);
  const [error, setError] = useState('');

  const [roomType, setRoomType] = useState(null);
  const [currentImage, setCurrentImage] = useState(0);
  const [activities, setActivities] = useState([]);

  const [roomCount, setRoomCount] = useState(1);
  const [guestNames, setGuestNames] = useState('');

  useEffect(() => {
    if (!roomTypeId) return;
    api.get(`/rooms/type/${roomTypeId}`)
      .then(res => {
        const data = res.data;
        data.image_urls = data.image_urls || [];
        data.amenities = data.amenities || [];
        setRoomType(data);
        if (data.branch_id) {
          api.get(`/activities/branch/${data.branch_id}`)
            .then(res => setActivities(res.data))
            .catch(() => setActivities([]));
        }
      })
      .catch(() => {
        setError('Failed to load room details.');
        setRoomType(null);
      });
  }, [roomTypeId]);

  const checkAvail = async () => {
    if (!checkIn || !checkOut) {
      setError('Please select both dates');
      return;
    }
    setLoadingAvail(true);
    setError('');
    try {
      const res = await api.get('/rooms/availability', {
        params: { room_type_id: roomTypeId, checkIn, checkOut }
      });
      setAvailability(res.data.available);
      setAvailabilityDetails(res.data.details || []);
    } catch (err) {
      setError('Failed to check availability');
    } finally {
      setLoadingAvail(false);
    }
  };

  const nights = checkIn && checkOut
    ? Math.ceil((new Date(checkOut) - new Date(checkIn)) / (1000 * 60 * 60 * 24))
    : 0;
  const roomCost = roomType && nights > 0 ? roomType.base_price * nights * roomCount : 0;

  const addToCart = () => {
    if (!roomType || !checkIn || !checkOut) return;
    const names = guestNames.split('\n').filter(n => n.trim());
    addRoomSelection({
      roomTypeId: roomType.id,
      checkIn,
      checkOut,
      pricePerNight: roomType.base_price,
      quantity: roomCount,
      guestNames: names
    });
    router.push('/checkout');
  };

  if (!roomType && !error) {
    return (
      <div className="min-h-screen bg-gray-50 p-6 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-brand-primary"></div>
      </div>
    );
  }

  if (error && !roomType) {
    return (
      <div className="min-h-screen bg-gray-50 p-6 flex items-center justify-center">
        <div className="bg-white p-8 rounded-xl shadow-md text-center">
          <h2 className="text-2xl font-bold text-red-600 mb-4">Room Not Available</h2>
          <p className="text-gray-700">{error}</p>
          <button onClick={() => router.push('/')} className="mt-4 bg-brand-primary text-white px-4 py-2 rounded-lg">Back to Home</button>
        </div>
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>{roomType ? `Book ${roomType.type_name} – IJA Resorts` : 'Book a Room – IJA Resorts'}</title>
        <meta name="description" content={`Book a ${roomType?.type_name || 'room'} at IJA Luxury Resorts. Ethiopia's finest eco‑tourism.`} />
      </Head>

      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-2xl mx-auto bg-white rounded-xl shadow-md p-8">
          <h1 className="text-3xl font-bold text-brand-primary mb-6">
            Book {roomType?.type_name || 'Room'}
          </h1>

          {/* Image Carousel */}
          {roomType && roomType.image_urls.length > 0 && (
            <div className="mb-6 relative">
              <img
                src={getImageUrl(roomType.image_urls[currentImage])}
                alt={roomType.type_name}
                className="w-full h-64 object-cover rounded-lg"
              />
              {roomType.image_urls.length > 1 && (
                <div className="absolute top-1/2 -translate-y-1/2 left-0 right-0 flex justify-between px-2">
                  <button
                    onClick={() => setCurrentImage(prev => (prev === 0 ? roomType.image_urls.length - 1 : prev - 1))}
                    className="bg-white bg-opacity-75 rounded-full p-2 shadow hover:bg-opacity-100"
                    type="button"
                  >
                    &lt;
                  </button>
                  <button
                    onClick={() => setCurrentImage(prev => (prev === roomType.image_urls.length - 1 ? 0 : prev + 1))}
                    className="bg-white bg-opacity-75 rounded-full p-2 shadow hover:bg-opacity-100"
                    type="button"
                  >
                    &gt;
                  </button>
                </div>
              )}
              <div className="flex justify-center mt-2 gap-2">
                {roomType.image_urls.map((_, idx) => (
                  <span
                    key={idx}
                    onClick={() => setCurrentImage(idx)}
                    className={`h-2 w-2 rounded-full cursor-pointer ${
                      idx === currentImage ? 'bg-brand-primary' : 'bg-gray-300'
                    }`}
                  ></span>
                ))}
              </div>
            </div>
          )}

          {/* Room details */}
          {roomType && (
            <div className="mb-6">
              <p className="text-gray-700">{roomType.description}</p>
              <p className="text-lg font-semibold mt-2">
                {formatPrice(roomType.base_price)} / {roomType.billing_type}
              </p>
              <div className="flex flex-wrap gap-4 mt-2 text-sm text-gray-600">
                <span className="flex items-center gap-1">
                  <i className="fas fa-user-friends text-brand-primary"></i> {roomType.adult_capacity || 1} Adults
                </span>
                <span className="flex items-center gap-1">
                  <i className="fas fa-baby text-brand-primary"></i> {roomType.infant_capacity || 0} Infants
                </span>
                <span className="flex items-center gap-1">
                  <i className="fas fa-users text-brand-primary"></i> Max {roomType.max_occupancy} guests
                </span>
                <span className="flex items-center gap-1">
                  <i className="fas fa-heart text-brand-primary"></i> Best for {roomType.best_for || 'couple'}
                </span>
              </div>

              {roomType.amenities && roomType.amenities.length > 0 && (
                <div className="mt-4">
                  <h4 className="font-medium text-gray-800 mb-2">Amenities</h4>
                  <div className="flex flex-wrap gap-3">
                    {roomType.amenities.map(a => (
                      <span
                        key={a.id}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs bg-gray-100 text-gray-700"
                      >
                        <i className={`fas ${a.icon_class} text-brand-primary`}></i> {a.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Cancellation policy */}
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800 mb-4">
            <strong>Cancellation Policy:</strong>
            <ul className="list-disc ml-4 mt-1">
              <li>Free cancellation up to 3 days before check‑in.</li>
              <li>25% penalty if cancelled after confirmation.</li>
              <li>No refund within 3 days of check‑in.</li>
            </ul>
          </div>

          {/* Date selection */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Check-in</label>
              <input
                type="date"
                value={checkIn}
                onChange={(e) => { setCheckIn(e.target.value); setAvailability(null); setAvailabilityDetails([]); }}
                className="w-full border border-gray-300 rounded-lg p-2 focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Check-out</label>
              <input
                type="date"
                value={checkOut}
                onChange={(e) => { setCheckOut(e.target.value); setAvailability(null); setAvailabilityDetails([]); }}
                className="w-full border border-gray-300 rounded-lg p-2 focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                required
              />
            </div>
          </div>

          <button
            type="button"
            onClick={checkAvail}
            disabled={loadingAvail}
            className="bg-brand-primary text-white px-4 py-2 rounded-lg hover:bg-brand-dark disabled:opacity-50 w-full transition"
          >
            {loadingAvail ? 'Checking...' : 'Check Availability'}
          </button>

          {error && <p className="text-red-500 text-sm mt-2">{error}</p>}

          {availabilityDetails.length > 0 && (
            <div className="mt-4 space-y-1">
              {availabilityDetails.map((d, idx) => (
                <div
                  key={idx}
                  className={`px-3 py-1 rounded text-sm ${
                    (d.total_rooms - d.booked_rooms) > 0
                      ? 'bg-green-100 text-green-800'
                      : 'bg-red-100 text-red-800'
                  }`}
                >
                  {new Date(d.date).toLocaleDateString()} – {d.total_rooms - d.booked_rooms} room(s) left
                </div>
              ))}
            </div>
          )}

          {/* Multi‑room and Guest names – only if roomType exists */}
          {availability && nights > 0 && roomType && (
            <div className="border-t pt-6 mt-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Number of Rooms</label>
                <select
                  value={roomCount}
                  onChange={(e) => setRoomCount(Number(e.target.value))}
                  className="w-full border border-gray-300 rounded-lg p-2"
                >
                  {[1,2,3,4,5].map(n => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Guest Names (one per line)</label>
                <textarea
                  rows={roomCount}
                  value={guestNames}
                  onChange={(e) => setGuestNames(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg p-2"
                  placeholder={`Guest 1\nGuest 2...`}
                />
              </div>
              <div className="flex justify-between">
                <span>{roomCount} room{roomCount > 1 ? 's' : ''} × {nights} night{nights > 1 ? 's' : ''} × {formatPrice(roomType.base_price)}</span>
                <span className="font-semibold">{formatPrice(roomCost)}</span>
              </div>
              <button
                type="button"
                onClick={addToCart}
                className="w-full bg-brand-primary text-white py-3 rounded-lg hover:bg-brand-dark font-semibold transition"
              >
                Add to Cart & Proceed to Checkout
              </button>
            </div>
          )}

          {/* Activities section */}
          {activities.length > 0 && (
            <div className="border-t pt-6 mt-6">
              <h3 className="text-lg font-semibold mb-3">Available Activities</h3>
              <div className="space-y-2">
                {activities.map(act => (
                  <div key={act.id} className="flex justify-between items-center">
                    <div>
                      <p className="font-medium">{act.name}</p>
                      <p className="text-sm text-gray-500">{formatPrice(act.price)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => addActivity(act)}
                      className="bg-brand-light text-black px-3 py-1 rounded text-sm hover:bg-green-600 transition"
                    >
                      + Add
                    </button>
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-500 mt-2">
                Activities will be added to your cart and included in the total at checkout.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}