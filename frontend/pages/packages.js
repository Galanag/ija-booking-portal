import { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { FiUsers, FiDollarSign, FiX, FiInfo, FiCheck, FiMapPin } from 'react-icons/fi';
import { BiChevronDown } from 'react-icons/bi';
import { motion } from 'framer-motion';
import api from '../lib/api';
import { getImageUrl } from '../lib/utils';
import { useCart } from '../lib/cart';

export default function PackagesPage() {
  const router = useRouter();
  const [branches, setBranches] = useState([]);
  const [selectedBranch, setSelectedBranch] = useState('all');
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedPackage, setSelectedPackage] = useState(null);
  const [groupSize, setGroupSize] = useState(1);
  const [depositPercent, setDepositPercent] = useState(25);
  const [customerNote, setCustomerNote] = useState('');
  const [openAccordion, setOpenAccordion] = useState(null);

  const [customIncluded, setCustomIncluded] = useState([]);
  const [customExcluded, setCustomExcluded] = useState([]);

  const { addActivity } = useCart();

  useEffect(() => {
    api.get('/rooms/branches').then(res => setBranches(res.data)).catch(() => {});
    fetchPackages('all');
  }, []);

  useEffect(() => {
    if (selectedPackage) {
      setCustomIncluded(selectedPackage.included || []);
      setCustomExcluded([]);
    }
  }, [selectedPackage]);

  const fetchPackages = async (branchId) => {
    setLoading(true);
    try {
      const res = await api.get(`/packages/branch/${branchId}`);
      setPackages(res.data);
      if (res.data.length > 0) setSelectedPackage(res.data[0]);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleBranchChange = (e) => {
    const branchId = e.target.value;
    setSelectedBranch(branchId);
    fetchPackages(branchId);
  };

  const currentPkg = selectedPackage;
  const fullBase = currentPkg ? currentPkg.base_price_per_person * groupSize : 0;
  const discountAmount = currentPkg ? (fullBase * (currentPkg.discount_percent || 0)) / 100 : 0;
  const baseTotal = fullBase - discountAmount;
  const customIncludedTotal = customIncluded.reduce((sum, item) => sum + (item.price || 0) * groupSize, 0);
  const customExcludedTotal = customExcluded.reduce((sum, item) => sum + (item.price || 0) * groupSize, 0);
  const estimatedTotal = baseTotal + customIncludedTotal + customExcludedTotal;
  const perPerson = groupSize > 0 ? estimatedTotal / groupSize : 0;
  const depositAmount = (estimatedTotal * depositPercent) / 100;

  const handleBook = () => {
    if (currentPkg) {
      const packageCartItem = {
        id: 'pkg-' + currentPkg.id,
        name: currentPkg.name,
        price: estimatedTotal,
        quantity: 1,
        type: 'package',
        customIncluded,
        customExcluded,
        note: customerNote,
        discountPercent: currentPkg.discount_percent || 0,
      };
      addActivity(packageCartItem);

      localStorage.setItem('packageDeposit', JSON.stringify({
        percent: depositPercent,
        amount: depositAmount,
        estimatedTotal,
        note: customerNote,
        customIncluded,
        customExcluded,
      }));
      router.push('/checkout');
    }
  };

  return (
    <>
      <Head>
        <title>Package Selection – IJA Resorts</title>
        <meta name="description" content="Choose your perfect group package to Ethiopia's finest eco-tourism destinations." />
      </Head>

      {/* Hero */}
      <div className="relative h-[60vh] overflow-hidden bg-black">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-dark via-black to-brand-primary opacity-80" />
        <div className="absolute inset-0">
          <div className="stars absolute inset-0" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-brand-light/10 via-transparent to-transparent" />
        </div>
        <div className="relative z-10 flex flex-col items-center justify-center h-full text-white text-center px-4">
          <motion.h1 initial={{ opacity: 0, y: -30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }} className="text-5xl md:text-7xl font-extrabold mb-4">
            Discover Our <span className="text-brand-gold">Packages</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.2 }} className="text-xl md:text-2xl max-w-2xl text-gray-200">
            Unforgettable group experiences at Ethiopia's most beautiful destinations.
          </motion.p>
        </div>
      </div>

      {/* Destination Selector */}
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8">
          <h2 className="text-3xl font-bold text-gray-800 mb-4 md:mb-0">Choose Your Destination</h2>
          <div className="relative inline-block w-72">
            <select
              value={selectedBranch}
              onChange={handleBranchChange}
              className="block w-full bg-white border border-gray-300 rounded-lg py-3 px-4 pr-10 appearance-none focus:outline-none focus:ring-2 focus:ring-brand-primary focus:border-transparent text-lg text-brand-primary"
            >
              <option value="all">All Destinations</option>
              {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <BiChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 text-xl pointer-events-none" />
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-brand-primary"></div></div>
        ) : packages.length === 0 ? (
          <p className="text-center text-gray-500 py-12">No packages available for this destination.</p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Package List */}
            <div className="space-y-4">
              {packages.map(pkg => (
                <div
                  key={pkg.id}
                  onClick={() => setSelectedPackage(pkg)}
                  className={`cursor-pointer bg-white rounded-xl shadow-md p-4 flex gap-4 items-center transition ${
                    selectedPackage?.id === pkg.id ? 'ring-2 ring-brand-primary' : 'hover:shadow-lg'
                  }`}
                >
                  {/* Use first image from image_urls array, fallback to image_url */}
                  {((pkg.image_urls && pkg.image_urls.length > 0) || pkg.image_url) ? (
                    <img
                      src={getImageUrl((pkg.image_urls && pkg.image_urls.length > 0) ? pkg.image_urls[0] : pkg.image_url)}
                      alt={pkg.name}
                      className="w-20 h-20 object-cover rounded-lg flex-shrink-0"
                    />
                  ) : (
                    <div className="w-20 h-20 bg-gray-200 rounded-lg flex items-center justify-center text-gray-400 flex-shrink-0">
                      <FiMapPin className="text-2xl" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="font-semibold text-lg truncate">{pkg.name}</h3>
                    <p className="text-sm text-gray-500">{pkg.times}</p>
                    <p className="text-brand-primary font-bold">
                      ETB {pkg.base_price_per_person?.toLocaleString()} / person
                    </p>
                    {pkg.discount_percent > 0 && (
                      <p className="text-xs text-green-600">({pkg.discount_percent}% off)</p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Package Details & Booking Widget */}
            {selectedPackage && (
              <div className="bg-white rounded-xl shadow-lg p-6">
                <h4 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                  <FiUsers className="text-brand-primary" /> Group Size
                </h4>
                <input
                  type="number"
                  min="1"
                  value={groupSize}
                  onChange={(e) => setGroupSize(Number(e.target.value) || 1)}
                  className="w-full border border-gray-300 rounded-lg p-3 text-lg focus:outline-none focus:ring-2 focus:ring-brand-primary"
                />

                {/* Description */}
                {currentPkg.description && (
                  <p className="text-gray-600 text-sm mt-3">{currentPkg.description}</p>
                )}

                {/* Image carousel (horizontal scroll) */}
                {currentPkg.image_urls && currentPkg.image_urls.length > 0 && (
                  <div className="flex overflow-x-auto gap-2 pb-2 mt-3">
                    {currentPkg.image_urls.map((img, idx) => (
                      <img
                        key={idx}
                        src={getImageUrl(img)}
                        alt={`${currentPkg.name} image ${idx + 1}`}
                        className="h-32 w-48 object-cover rounded-lg flex-shrink-0"
                      />
                    ))}
                  </div>
                )}
                {!currentPkg.image_urls && currentPkg.image_url && (
                  <img
                    src={getImageUrl(currentPkg.image_url)}
                    alt={currentPkg.name}
                    className="h-32 w-full object-cover rounded-lg mt-3"
                  />
                )}

                {/* Price Breakdown */}
                <div className="mt-6 bg-gray-50 rounded-lg p-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-gray-600">Estimated Total</span>
                    <span className="text-2xl font-bold text-brand-primary">ETB {estimatedTotal.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Per Person</span>
                    <span className="text-lg font-semibold text-brand-dark">ETB {perPerson.toLocaleString()}</span>
                  </div>
                  {currentPkg.discount_percent > 0 && (
                    <p className="text-sm text-green-600 mt-1">
                      {currentPkg.discount_percent}% discount applied (-ETB {discountAmount.toLocaleString()})
                    </p>
                  )}
                  <div className="mt-3 border-t pt-3">
                    <label className="text-sm text-gray-600 flex items-center gap-1">
                      <FiInfo /> Minimum deposit 25%
                    </label>
                    <input
                      type="range"
                      min="25"
                      max="100"
                      value={depositPercent}
                      onChange={(e) => setDepositPercent(Number(e.target.value))}
                      className="w-full mt-1"
                    />
                    <div className="flex justify-between text-xs text-gray-500">
                      <span>25%</span><span>50%</span><span>100%</span>
                    </div>
                    <p className="text-lg font-bold mt-2 text-brand-primary">
                      Deposit: ETB {depositAmount.toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Customization */}
                <div className="mt-4">
                  <h4 className="font-medium text-gray-800 mb-2">Customize Your Package</h4>
                  <p className="text-xs text-gray-500 mb-2">Uncheck items you don't need – price will be reduced.</p>
                  {currentPkg.included.map((item, idx) => {
                    const isSelected = customIncluded.some(i => i.label === item.label);
                    return (
                      <label key={idx} className="flex items-center gap-2 py-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {
                            if (isSelected) setCustomIncluded(customIncluded.filter(i => i.label !== item.label));
                            else setCustomIncluded([...customIncluded, item]);
                          }}
                          className="text-brand-primary focus:ring-brand-primary rounded"
                        />
                        <span className="text-sm text-gray-700">{item.label}</span>
                        {item.price > 0 && <span className="text-xs text-gray-500">(+ETB {item.price}/person)</span>}
                      </label>
                    );
                  })}

                  <p className="text-xs text-gray-500 mt-3 mb-2">Add optional extras – price will increase.</p>
                  {currentPkg.excluded.map((item, idx) => {
                    const isSelected = customExcluded.some(i => i.label === item.label);
                    return (
                      <label key={idx} className="flex items-center gap-2 py-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {
                            if (isSelected) setCustomExcluded(customExcluded.filter(i => i.label !== item.label));
                            else setCustomExcluded([...customExcluded, item]);
                          }}
                          className="text-brand-primary focus:ring-brand-primary rounded"
                        />
                        <span className="text-sm text-gray-700">{item.label}</span>
                        {item.price > 0 && <span className="text-xs text-gray-500">(+ETB {item.price}/person)</span>}
                      </label>
                    );
                  })}
                </div>

                {/* Customer Note */}
                <div className="mt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Special Requests / Comments</label>
                  <textarea
                    value={customerNote}
                    onChange={(e) => setCustomerNote(e.target.value)}
                    rows="2"
                    className="w-full border border-gray-300 rounded-lg p-2"
                    placeholder="Any special requests or notes for the team..."
                  />
                </div>

                <button
                  onClick={handleBook}
                  className="w-full mt-6 bg-brand-primary text-white py-3 rounded-lg font-semibold hover:bg-brand-dark transition"
                >
                  <FiDollarSign className="inline mr-2" /> Book with {depositPercent}% Deposit
                </button>
                <p className="text-xs text-gray-500 mt-2 text-center">
                  * Final price will be confirmed after your order. You will be contacted by our team.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Included & Excluded Accordions */}
        {currentPkg && (
          <div className="mt-12 max-w-3xl mx-auto">
            <div className="border rounded-xl overflow-hidden">
              <button
                onClick={() => setOpenAccordion(openAccordion === 'included' ? null : 'included')}
                className="w-full flex justify-between items-center px-6 py-4 bg-gray-50 hover:bg-gray-100 transition"
              >
                <span className="text-lg font-medium text-gray-800">What's Included</span>
                <BiChevronDown className={`transform transition ${openAccordion === 'included' ? 'rotate-180' : ''}`} />
              </button>
              {openAccordion === 'included' && (
                <div className="px-6 py-4 bg-white">
                  <ul className="space-y-2">
                    {currentPkg.included.map((item, idx) => (
                      <li key={idx} className="flex items-center gap-2 text-gray-700">
                        <FiCheck className="text-green-500 flex-shrink-0" /> {item.label}
                        {item.price > 0 && <span className="text-xs text-gray-500">(+ETB {item.price}/person)</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <div className="border rounded-xl overflow-hidden mt-2">
              <button
                onClick={() => setOpenAccordion(openAccordion === 'excluded' ? null : 'excluded')}
                className="w-full flex justify-between items-center px-6 py-4 bg-gray-50 hover:bg-gray-100 transition"
              >
                <span className="text-lg font-medium text-gray-800">What's Excluded</span>
                <BiChevronDown className={`transform transition ${openAccordion === 'excluded' ? 'rotate-180' : ''}`} />
              </button>
              {openAccordion === 'excluded' && (
                <div className="px-6 py-4 bg-white">
                  <ul className="space-y-2">
                    {currentPkg.excluded.map((item, idx) => (
                      <li key={idx} className="flex items-center gap-2 text-gray-700">
                        <FiX className="text-red-500 flex-shrink-0" /> {item.label}
                        {item.price > 0 && <span className="text-xs text-gray-500">(+ETB {item.price}/person)</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <style jsx>{`
        .stars {
          background: transparent url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><circle cx="50" cy="50" r="3" fill="white" opacity="0.7"/><circle cx="20" cy="80" r="2" fill="white" opacity="0.9"/><circle cx="80" cy="20" r="2.5" fill="white" opacity="0.8"/><circle cx="10" cy="40" r="1.5" fill="white" opacity="0.6"/><circle cx="90" cy="70" r="2" fill="white" opacity="0.7"/></svg>') repeat;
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