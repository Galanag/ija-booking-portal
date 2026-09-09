import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Image from 'next/image';
import api from '../../lib/api';
import { useCart } from '../../lib/cart';
import { getImageUrl } from '../../lib/utils';
import { useCurrency } from '../../lib/currency';

export default function ActivitiesPage() {
  const router = useRouter();
  const { branchId } = router.query;
  const [branches, setBranches] = useState([]);
  const [activities, setActivities] = useState([]);
  const [branchName, setBranchName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { addActivity } = useCart();

  // Ref to prevent duplicate entrance addition
  const entranceAddedRef = useRef(false);

  // Fetch branches for sidebar
  useEffect(() => {
    api.get('/rooms/branches')
      .then(res => setBranches(res.data))
      .catch(() => {});
  }, []);

  // Fetch activities and branch name
  useEffect(() => {
    if (!branchId) return;
    const fetchData = async () => {
      try {
        setLoading(true);
        const branchRes = await api.get(`/rooms/branches`);
        const branch = branchRes.data.find(b => b.id == branchId);
        if (branch) setBranchName(branch.name);

        const actRes = await api.get(`/activities/branch/${branchId}`);
        const processed = actRes.data.map(act => ({
          ...act,
          image_urls: act.image_urls || []
        }));
        setActivities(processed);
      } catch (err) {
        setError('Failed to load activities.');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [branchId]);

  // Auto‑add entrance fee only once per branch visit
  useEffect(() => {
    if (router.query.entrance === '1' && branchId && !entranceAddedRef.current) {
      const currentBranch = branches.find(b => b.id == branchId);
      if (currentBranch) {
        const entranceActivity = {
          id: `entrance-${branchId}`,
          name: `Entrance Fee - ${currentBranch.name}`,
          price: currentBranch.entrance_fee || 500,
          quantity: 1,
          type: 'entrance',
        };
        addActivity(entranceActivity);
        entranceAddedRef.current = true;
        // Remove the query parameter to prevent re‑adding on refresh
        router.replace(`/activities/${branchId}`, undefined, { shallow: true });
      }
    }
  }, [branchId, router.query.entrance, branches]);

  return (
    <>
      <Head>
        <title>{branchName ? `${branchName} Activities – IJA Resorts` : 'Activities – IJA Resorts'}</title>
        <meta name="description" content={`Explore activities and experiences at ${branchName || 'our resorts'}.`} />
        {/* JSON-LD structured data for SEO */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'TouristAttraction',
              name: branchName ? `${branchName} – IJA Resorts` : 'IJA Resorts Activities',
              description: `Explore activities and experiences at ${branchName || 'our luxury eco-tourism resorts in Ethiopia'}.`,
              url: `https://booking.ijadevelopers.com/activities/${branchId || ''}`,
              provider: {
                '@type': 'Organization',
                name: 'IJA Developers',
                url: 'https://booking.ijadevelopers.com',
              },
            }),
          }}
        />
      </Head>

      <div className="min-h-screen bg-gray-50 flex">
        {/* Mobile sidebar toggle */}
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="lg:hidden fixed bottom-4 left-4 z-50 bg-blue-900 text-white p-3 rounded-full shadow-lg"
        >
          {sidebarOpen ? '✕' : '🏨'}
        </button>

        {/* Sidebar */}
        <div className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-white shadow-xl transform transition-transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}>
          <div className="p-4">
            <h2 className="text-xl font-bold text-blue-900 mb-4">Destinations</h2>
            <nav className="space-y-1">
              {branches.map(branch => (
                <button
                  key={branch.id}
                  onClick={() => {
                    router.push(`/activities/${branch.id}`);
                    setSidebarOpen(false);
                  }}
                  className={`w-full text-left py-2 px-3 rounded-lg transition ${
                    branch.id == branchId ? 'bg-blue-100 text-blue-900 font-semibold' : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  {branch.name}
                </button>
              ))}
            </nav>
          </div>
        </div>

        {sidebarOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-30 z-30 lg:hidden" onClick={() => setSidebarOpen(false)} />
        )}

        {/* Main content */}
        <div className="flex-1 p-6">
          <h1 className="text-3xl font-bold text-blue-900 mb-2">
            {branchName ? `${branchName} – Activities` : 'Activities'}
          </h1>
          <p className="text-gray-600 mb-8">Add exciting experiences to your stay.</p>

          {/* Entrance fee auto‑added notification */}
          {router.query.entrance === '1' && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-4">
              <p className="text-green-700 text-sm">
                ✅ Entrance fee has been added to your cart. You can now add activities below.
              </p>
            </div>
          )}

          {loading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-900"></div>
            </div>
          ) : error ? (
            <div className="text-center py-12">
              <p className="text-red-500 text-lg">{error}</p>
              <button
                onClick={() => window.location.reload()}
                className="mt-4 bg-blue-900 text-white px-4 py-2 rounded-lg hover:bg-blue-800"
              >
                Try Again
              </button>
            </div>
          ) : activities.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-500 text-lg">No activities available for this branch yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {activities.map(act => (
                <ActivityCard key={act.id} activity={act} onAdd={() => addActivity(act)} />
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function ActivityCard({ activity, onAdd }) {
  const [currentImage, setCurrentImage] = useState(0);
  const { formatPrice } = useCurrency();

  return (
    <div className="bg-white rounded-xl shadow-md overflow-hidden flex flex-col hover:shadow-lg transition-shadow">
      {activity.image_urls.length > 0 ? (
        <div className="relative h-48 group">
          <Image
            src={getImageUrl(activity.image_urls[currentImage])}
            alt={activity.name}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            loading="lazy"
            className="object-cover"
            unoptimized
          />
          {activity.image_urls.length > 1 && (
            <>
              <div className="absolute top-1/2 -translate-y-1/2 left-0 right-0 flex justify-between px-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={(e) => { e.stopPropagation(); setCurrentImage(prev => (prev === 0 ? activity.image_urls.length - 1 : prev - 1)); }}
                  className="bg-white bg-opacity-75 rounded-full p-2 shadow hover:bg-opacity-100 transition"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); setCurrentImage(prev => (prev === activity.image_urls.length - 1 ? 0 : prev + 1)); }}
                  className="bg-white bg-opacity-75 rounded-full p-2 shadow hover:bg-opacity-100 transition"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
              <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1.5">
                {activity.image_urls.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={(e) => { e.stopPropagation(); setCurrentImage(idx); }}
                    className={`h-2 w-2 rounded-full transition-all ${idx === currentImage ? 'bg-blue-900 scale-125' : 'bg-white bg-opacity-70 hover:bg-opacity-100'}`}
                    aria-label={`View image ${idx + 1}`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="h-48 bg-gray-200 flex items-center justify-center text-gray-400">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </div>
      )}
      <div className="p-5 flex flex-col flex-1">
        <h3 className="font-semibold text-xl text-blue-900 mb-1">{activity.name}</h3>
        {activity.description && <p className="text-gray-500 text-sm mt-1 flex-1 line-clamp-3">{activity.description}</p>}
        <div className="mt-4 flex items-center justify-between">
          <span className="text-2xl font-bold text-blue-900">{formatPrice(activity.price)}</span>
          <button onClick={onAdd} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition active:scale-95 transform">
            Add to Cart
          </button>
        </div>
      </div>
    </div>
  );
}