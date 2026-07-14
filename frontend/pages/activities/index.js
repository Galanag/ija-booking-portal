import { useState, useEffect } from 'react';
import Head from 'next/head';
import api from '../../lib/api';
import { getImageUrl } from '../../lib/utils';
import Image from 'next/image';

export default function ActivitiesIndex() {
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/rooms/branches')
      .then(res => setBranches(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <Head>
        <title>Activities & Experiences – IJA Resorts</title>
        <meta name="description" content="Discover exciting activities and experiences at our luxury eco‑tourism resorts in Ethiopia." />
      </Head>

      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-3xl font-bold text-blue-900 mb-2">Activities & Experiences</h1>
          <p className="text-gray-600 mb-8">Choose a destination to explore available activities.</p>

          {loading ? (
            <p className="text-center text-gray-500">Loading destinations...</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {branches.map(branch => (
                <div key={branch.id} className="bg-white rounded-xl shadow-md overflow-hidden flex flex-col">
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
                      No Image
                    </div>
                  )}
                  <div className="p-4 flex flex-col flex-1">
                    <h3 className="font-semibold text-lg text-blue-900">{branch.name}</h3>
                    <p className="text-gray-500 text-sm mt-1 flex-1">{branch.location}</p>
                    <a
                      href={`/activities/${branch.id}`}
                      className="mt-4 bg-blue-900 text-white px-4 py-2 rounded-lg hover:bg-blue-800 text-center transition"
                    >
                      View Activities
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}