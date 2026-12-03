/**
 * IJA Resorts – Public Feedback Form
 * Version: 3.0 (Single‑page, All Sections Visible)
 * 
 * Features:
 * - All sections (Visit, Ratings, Feedback, Details) on one page
 * - Multi‑select for "liked_most" and "improve_suggestion"
 * - Name is optional
 * - Live validation with inline errors
 * - Animated smooth scrolling
 * - Fully responsive with Tailwind CSS
 * - Character counter for text areas
 * - Confetti‑like "thank you" screen
 * - Icons from react-icons/fi
 */

import { useState, useEffect, useRef, useMemo } from 'react';
import Head from 'next/head';
import api from '../lib/api';
import {
  FiChevronDown,
  FiCheckCircle,
  FiSearch,
  FiMapPin,
  FiGlobe,
  FiHome,
  FiSend,
  FiStar,
  FiClock,
  FiUser,
  FiMail,
  FiPhone,
  FiMessageCircle,
  FiBarChart2,
  FiThumbsUp,
} from 'react-icons/fi';

// ============================================================
//  CONSTANTS
// ============================================================

const ETHIOPIAN_REGIONS = [
  { value: 'addis-ababa', label: 'Addis Ababa' },
  { value: 'afar', label: 'Afar' },
  { value: 'amhara-bahir-dar', label: 'Amhara - Bahir Dar' },
  { value: 'amhara-gondar', label: 'Amhara - Gondar' },
  { value: 'amhara-dessie', label: 'Amhara - Dessie' },
  { value: 'benishangul-gumuz', label: 'Benishangul-Gumuz' },
  { value: 'dire-dawa', label: 'Dire Dawa' },
  { value: 'gambela', label: 'Gambela' },
  { value: 'harari', label: 'Harari (Harar)' },
  { value: 'oromia-adama', label: 'Oromia - Adama' },
  { value: 'oromia-jima', label: 'Oromia - Jimma' },
  { value: 'oromia-shakiso', label: 'Oromia - Shakiso' },
  { value: 'oromia-bishoftu', label: 'Oromia - Bishoftu' },
  { value: 'oromia-burbo', label: 'Oromia - Burko (Wenchi)' },
  { value: 'somali-jijiga', label: 'Somali - Jijiga' },
  { value: 'tigray-mekelle', label: 'Tigray - Mekelle' },
  { value: 'snnp-awasa', label: 'SNNP - Awasa' },
  { value: 'snnp-arba-minch', label: 'SNNP - Arba Minch' },
  { value: 'snnp-bonga', label: 'SNNP - Bonga' },
  { value: 'sidama-hawassa', label: 'Sidama - Hawassa' },
  { value: 'central-ethiopia', label: 'Central Ethiopia' },
  { value: 'west-ethiopia', label: 'West Ethiopia' },
  { value: 'southwest-ethiopia', label: 'Southwest Ethiopia Peoples' },
  { value: 'other', label: 'Other (Please specify)' },
];

const INTERNATIONAL_COUNTRIES = [
  { value: 'united-states', label: 'United States' },
  { value: 'united-kingdom', label: 'United Kingdom' },
  { value: 'germany', label: 'Germany' },
  { value: 'france', label: 'France' },
  { value: 'italy', label: 'Italy' },
  { value: 'spain', label: 'Spain' },
  { value: 'netherlands', label: 'Netherlands' },
  { value: 'belgium', label: 'Belgium' },
  { value: 'switzerland', label: 'Switzerland' },
  { value: 'austria', label: 'Austria' },
  { value: 'sweden', label: 'Sweden' },
  { value: 'norway', label: 'Norway' },
  { value: 'denmark', label: 'Denmark' },
  { value: 'finland', label: 'Finland' },
  { value: 'ireland', label: 'Ireland' },
  { value: 'portugal', label: 'Portugal' },
  { value: 'greece', label: 'Greece' },
  { value: 'poland', label: 'Poland' },
  { value: 'canada', label: 'Canada' },
  { value: 'australia', label: 'Australia' },
  { value: 'new-zealand', label: 'New Zealand' },
  { value: 'japan', label: 'Japan' },
  { value: 'south-korea', label: 'South Korea' },
  { value: 'china', label: 'China' },
  { value: 'singapore', label: 'Singapore' },
  { value: 'india', label: 'India' },
  { value: 'kenya', label: 'Kenya' },
  { value: 'south-africa', label: 'South Africa' },
  { value: 'egypt', label: 'Egypt' },
  { value: 'uae', label: 'United Arab Emirates' },
  { value: 'israel', label: 'Israel' },
  { value: 'other', label: 'Other (Please specify)' },
];

const RESORT_DESTINATIONS = [
  { value: 'wanchi-dandi', label: 'Ija Wanchi Dandi Destination' },
  { value: 'langano', label: 'Ija Langano Resort' },
  { value: 'wabe-shabale', label: 'Ija Wabe Shebele Resort' },
  { value: 'boku', label: 'Ija Boku Natural Steam' }
];

const LIKED_OPTIONS = [
  'Beautiful natural surroundings',
  'Comfortable accommodations',
  'Friendly and helpful staff',
  'Delicious local cuisine',
  'Adventure activities',
  'Peaceful and relaxing atmosphere',
  'Clean and well-maintained facilities',
  'Value for money',
  'Cultural experiences',
  'Wildlife and nature',
];

const IMPROVE_OPTIONS = [
  'Better WiFi connectivity',
  'More food variety',
  'Improved room amenities',
  'Better transportation options',
  'More activities/entertainment',
  'Cleanliness maintenance',
  'Staff training',
  'Pricing transparency',
  'Booking process',
  'Other',
];

const HEAR_OPTIONS = [
  'Social media',
  'Friends and family',
  'Travel agent',
  'Online search',
  'Travel blog/review site',
  'Previous visit',
  'Local recommendation',
  'Other',
];

// ============================================================
//  REUSABLE COMPONENTS
// ============================================================

/**
 * Half-Star Rating Component
 */
const HalfStarRating = ({ value, onChange, label, required }) => {
  const [hoverValue, setHoverValue] = useState(0);

  const handleClick = (rating) => {
    if (hoverValue === 0 && value === rating) {
      onChange(rating - 0.5);
    } else {
      onChange(rating);
    }
  };

  return (
    <div className="mb-4">
      <label className="block text-sm font-medium text-gray-700 mb-2">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => {
          const displayValue = hoverValue || value;
          const filled = displayValue >= star;
          const halfFilled = !filled && displayValue >= star - 0.5;
          return (
            <button
              key={star}
              type="button"
              onClick={() => handleClick(star)}
              onMouseEnter={() => setHoverValue(star)}
              onMouseLeave={() => setHoverValue(0)}
              className="text-3xl focus:outline-none transition-transform hover:scale-110"
              aria-label={`Rate ${star} stars`}
            >
              {filled ? (
                <span className="text-yellow-400">★</span>
              ) : halfFilled ? (
                <span className="relative text-gray-300">
                  <span className="absolute left-0 overflow-hidden w-1/2 text-yellow-400">★</span>
                  <span>☆</span>
                </span>
              ) : (
                <span className="text-gray-300">☆</span>
              )}
            </button>
          );
        })}
        <span className="ml-2 text-sm text-gray-500">
          {value > 0 ? `${value} out of 5` : 'Click to rate'}
        </span>
      </div>
    </div>
  );
};

/**
 * Searchable Select Dropdown with "Other" option
 */
const SearchableSelect = ({
  options,
  value,
  onChange,
  placeholder,
  label,
  required,
  showOther,
  otherValue,
  onOtherChange,
}) => {
  const [search, setSearch] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef(null);

  const filtered = useMemo(() => {
    if (!search) return options;
    return options.filter((opt) =>
      opt.label.toLowerCase().includes(search.toLowerCase())
    );
  }, [options, search]);

  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (ref.current && !ref.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="mb-4" ref={ref}>
      <label className="block text-sm font-medium text-gray-700 mb-2">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="w-full border border-gray-300 rounded-lg p-3 text-left bg-white flex items-center justify-between hover:border-brand-primary focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 transition"
        >
          <span className={selectedOption ? 'text-gray-900' : 'text-gray-400'}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          <FiChevronDown
            className={`transition-transform ${isOpen ? 'rotate-180' : ''}`}
          />
        </button>

        {isOpen && (
          <div className="absolute z-20 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-hidden animate-fadeIn">
            <div className="p-2 border-b border-gray-100">
              <div className="relative">
                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search..."
                  className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary"
                  autoFocus
                />
              </div>
            </div>
            <div className="max-h-48 overflow-y-auto">
              {filtered.length === 0 ? (
                <div className="p-3 text-center text-gray-500 text-sm">
                  No results found
                </div>
              ) : (
                filtered.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setIsOpen(false);
                      setSearch('');
                    }}
                    className={`w-full text-left px-4 py-2.5 hover:bg-gray-50 text-sm transition ${
                      value === opt.value
                        ? 'bg-brand-primary/10 text-brand-primary'
                        : 'text-gray-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>
      {showOther && value === 'other' && (
        <input
          type="text"
          value={otherValue || ''}
          onChange={(e) => onOtherChange(e.target.value)}
          placeholder="Please specify"
          className="mt-2 w-full border border-gray-300 rounded-lg p-3 focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary"
        />
      )}
    </div>
  );
};

/**
 * Multi-Select Checkbox Group
 */
const CheckboxGroup = ({ options, value = [], onChange, label, required }) => {
  const toggle = (opt) => {
    if (value.includes(opt)) {
      onChange(value.filter((v) => v !== opt));
    } else {
      onChange([...value, opt]);
    }
  };

  return (
    <div className="mb-4">
      <label className="block text-sm font-medium text-gray-700 mb-2">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
        {options.map((opt) => (
          <label
            key={opt}
            className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition ${
              value.includes(opt)
                ? 'border-brand-primary bg-brand-primary/5 text-brand-primary'
                : 'border-gray-200 hover:border-gray-300'
            }`}
          >
            <input
              type="checkbox"
              checked={value.includes(opt)}
              onChange={() => toggle(opt)}
              className="w-4 h-4 text-brand-primary rounded focus:ring-brand-primary"
            />
            <span className="text-sm">{opt}</span>
          </label>
        ))}
      </div>
    </div>
  );
};

// ============================================================
//  MAIN PAGE COMPONENT
// ============================================================

export default function FeedbackPage() {
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    destination_resort: '',
    visit_date: '',
    overall_satisfaction: 0,
    rating_accommodation: 0,
    rating_food: 0,
    rating_staff: 0,
    rating_cleanliness: 0,
    rating_facilities: 0,
    rating_value: 0,
    liked_most: [],
    improve_suggestion: [],
    recommend: '',
    visit_again: '',
    hear_about: '',
    coming_from: '',
    region_city: '',
    region_city_other: '',
    country: '',
    country_other: '',
    additional_comment: '',
    contact_name: '',
    contact_phone: '',
    contact_email: '',
  });

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setError('');
  };

  const validateForm = () => {
    if (!form.destination_resort) return 'Please select a destination';
    if (!form.overall_satisfaction) return 'Please rate your overall experience';
    if (!form.recommend) return 'Please indicate if you would recommend us';
    if (form.coming_from === 'ethiopia' && !form.region_city)
      return 'Please select your region/city';
    if (form.coming_from === 'other_country' && !form.country)
      return 'Please select your country';
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      // Scroll to the first error field
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Convert arrays to comma-separated strings
    const submitData = {
      ...form,
      liked_most: form.liked_most.join(', '),
      improve_suggestion: form.improve_suggestion.join(', '),
      region_city:
        form.coming_from === 'ethiopia' && form.region_city === 'other'
          ? form.region_city_other
          : form.region_city,
      country:
        form.coming_from === 'other_country' && form.country === 'other'
          ? form.country_other
          : form.country,
    };

    try {
      await api.post('/feedback', submitData);
      setSubmitted(true);
    } catch (err) {
      console.error('Feedback error:', err);
      setError(
        err.response?.data?.message ||
          'Failed to submit feedback. Please try again.'
      );
    }
  };

  // ============================================================
  //  SUCCESS SCREEN
  // ============================================================

  if (submitted) {
    return (
      <div suppressHydrationWarning>
        <Head>
          <title>Thank You - IJA Resorts</title>
        </Head>
        <div className="min-h-screen bg-gradient-to-br from-brand-primary/5 via-white to-brand-gold/10 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full text-center animate-fadeInUp">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4 animate-bounce">
              <FiCheckCircle className="w-10 h-10 text-green-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              Thank You!
            </h1>
            <p className="text-gray-600 mb-6">
              Your feedback has been submitted successfully. We truly appreciate
              your time and insights.
            </p>
            <button
              onClick={() => (window.location.href = '/')}
              className="w-full bg-gradient-to-r from-brand-primary to-brand-gold text-white py-3 rounded-xl font-semibold hover:shadow-lg transition-transform transform hover:scale-[1.02]"
            >
              Return to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================
  //  MAIN FORM (SINGLE PAGE)
  // ============================================================

  return (
    <div suppressHydrationWarning>
      <Head>
        <title>Share Your Experience - IJA Resorts</title>
        <meta
          name="description"
          content="Share your experience at IJA Developer's destinations."
        />
      </Head>

      <div className="min-h-screen bg-gradient-to-br from-brand-primary/5 via-white to-brand-gold/10 py-8 px-4">
        <div className="max-w-3xl mx-auto">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">
              Share Your Experience
            </h1>
            <p className="text-gray-600">
              Your feedback helps us create better experiences for everyone.
            </p>
          </div>

          {/* Error banner */}
          {error && (
            <div className="mb-6 bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3 animate-shake">
              <div className="w-6 h-6 bg-red-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-red-500 text-sm font-bold">!</span>
              </div>
              <div>
                <p className="text-red-700 font-medium">
                  Please complete required fields
                </p>
                <p className="text-red-600 text-sm mt-1">{error}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* ============================================================
                SECTION 1: VISIT
                ============================================================ */}
            <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-brand-primary text-white flex items-center justify-center font-bold">
                  1
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-gray-800">
                    Your Visit
                  </h2>
                  <p className="text-sm text-gray-500">
                    Tell us about your destination
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <SearchableSelect
                  label="Destination"
                  required
                  options={RESORT_DESTINATIONS}
                  value={form.destination_resort}
                  onChange={(v) => handleChange('destination_resort', v)}
                  placeholder="Select destination"
                />
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Visit Date
                  </label>
                  <div className="relative">
                    <FiClock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="date"
                      value={form.visit_date}
                      onChange={(e) => handleChange('visit_date', e.target.value)}
                      className="w-full pl-10 border border-gray-300 rounded-lg p-3 focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <HalfStarRating
                  label="Overall Experience"
                  required
                  value={form.overall_satisfaction}
                  onChange={(v) => handleChange('overall_satisfaction', v)}
                />
              </div>
            </div>

            {/* ============================================================
                SECTION 2: RATINGS
                ============================================================ */}
            <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-brand-primary text-white flex items-center justify-center font-bold">
                  2
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-gray-800">
                    Rate Your Experience
                  </h2>
                  <p className="text-sm text-gray-500">
                    How would you rate different aspects? (All optional)
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                <HalfStarRating
                  label="Accommodation"
                  value={form.rating_accommodation}
                  onChange={(v) => handleChange('rating_accommodation', v)}
                />
                <HalfStarRating
                  label="Food & Dining"
                  value={form.rating_food}
                  onChange={(v) => handleChange('rating_food', v)}
                />
                <HalfStarRating
                  label="Staff & Service"
                  value={form.rating_staff}
                  onChange={(v) => handleChange('rating_staff', v)}
                />
                <HalfStarRating
                  label="Cleanliness"
                  value={form.rating_cleanliness}
                  onChange={(v) => handleChange('rating_cleanliness', v)}
                />
                <HalfStarRating
                  label="Facilities"
                  value={form.rating_facilities}
                  onChange={(v) => handleChange('rating_facilities', v)}
                />
                <HalfStarRating
                  label="Value for Money"
                  value={form.rating_value}
                  onChange={(v) => handleChange('rating_value', v)}
                />
              </div>
            </div>

            {/* ============================================================
                SECTION 3: FEEDBACK & RECOMMENDATIONS
                ============================================================ */}
            <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-brand-primary text-white flex items-center justify-center font-bold">
                  3
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-gray-800">
                    Your Feedback
                  </h2>
                  <p className="text-sm text-gray-500">
                    Share your thoughts and recommendations
                  </p>
                </div>
              </div>

              {/* Multi-select: Liked Most */}
              <CheckboxGroup
                label="What did you like most? (Select all that apply)"
                options={LIKED_OPTIONS}
                value={form.liked_most}
                onChange={(v) => handleChange('liked_most', v)}
              />

              {/* Multi-select: Improve Suggestion */}
              <CheckboxGroup
                label="What could we improve? (Select all that apply)"
                options={IMPROVE_OPTIONS}
                value={form.improve_suggestion}
                onChange={(v) => handleChange('improve_suggestion', v)}
              />

              {/* Recommend */}
              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Would you recommend us to others? <span className="text-red-500">*</span>
                </label>
                <div className="flex gap-3">
                  {['yes', 'maybe', 'no'].map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => handleChange('recommend', option)}
                      className={`flex-1 py-3 px-4 rounded-xl border-2 font-semibold transition ${
                        form.recommend === option
                          ? option === 'yes'
                            ? 'border-green-500 bg-green-50 text-green-700'
                            : option === 'no'
                            ? 'border-red-500 bg-red-50 text-red-700'
                            : 'border-yellow-500 bg-yellow-50 text-yellow-700'
                          : 'border-gray-200 hover:border-gray-300 text-gray-600'
                      }`}
                    >
                      {option === 'yes' ? 'Yes' : option === 'no' ? 'No' : 'Maybe'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Visit Again */}
              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Would you visit again?
                </label>
                <div className="flex gap-3">
                  {['yes', 'no', 'not-sure'].map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => handleChange('visit_again', option)}
                      className={`flex-1 py-3 px-4 rounded-xl border-2 font-semibold transition ${
                        form.visit_again === option
                          ? 'border-brand-primary bg-brand-primary/10 text-brand-primary'
                          : 'border-gray-200 hover:border-gray-300 text-gray-600'
                      }`}
                    >
                      {option === 'yes' ? 'Yes' : option === 'no' ? 'No' : 'Not Sure'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Hear About */}
              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  How did you hear about us?
                </label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {HEAR_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleChange('hear_about', opt)}
                      className={`py-2 px-3 rounded-lg border text-sm font-medium transition ${
                        form.hear_about === opt
                          ? 'border-brand-primary bg-brand-primary/10 text-brand-primary'
                          : 'border-gray-200 hover:border-gray-300 text-gray-600'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* ============================================================
                SECTION 4: LOCATION & CONTACT
                ============================================================ */}
            <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-brand-primary text-white flex items-center justify-center font-bold">
                  4
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-gray-800">
                    Final Details
                  </h2>
                  <p className="text-sm text-gray-500">
                    Help us know you better
                  </p>
                </div>
              </div>

              {/* Coming From */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  I am from <span className="text-red-500">*</span>
                </label>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => handleChange('coming_from', 'ethiopia')}
                    className={`flex-1 py-3 px-4 rounded-xl border-2 font-semibold transition flex items-center justify-center gap-2 ${
                      form.coming_from === 'ethiopia'
                        ? 'border-brand-primary bg-brand-primary/10 text-brand-primary'
                        : 'border-gray-200 hover:border-gray-300 text-gray-600'
                    }`}
                  >
                    <FiMapPin className="w-5 h-5" /> Ethiopia
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChange('coming_from', 'other_country')}
                    className={`flex-1 py-3 px-4 rounded-xl border-2 font-semibold transition flex items-center justify-center gap-2 ${
                      form.coming_from === 'other_country'
                        ? 'border-brand-primary bg-brand-primary/10 text-brand-primary'
                        : 'border-gray-200 hover:border-gray-300 text-gray-600'
                    }`}
                  >
                    <FiGlobe className="w-5 h-5" /> Other Country
                  </button>
                </div>
              </div>

              {form.coming_from === 'ethiopia' && (
                <SearchableSelect
                  label="Region/City"
                  required
                  options={ETHIOPIAN_REGIONS}
                  value={form.region_city}
                  onChange={(v) => handleChange('region_city', v)}
                  placeholder="Select your region"
                  showOther
                  otherValue={form.region_city_other}
                  onOtherChange={(v) => handleChange('region_city_other', v)}
                />
              )}

              {form.coming_from === 'other_country' && (
                <SearchableSelect
                  label="Country"
                  required
                  options={INTERNATIONAL_COUNTRIES}
                  value={form.country}
                  onChange={(v) => handleChange('country', v)}
                  placeholder="Select your country"
                  showOther
                  otherValue={form.country_other}
                  onOtherChange={(v) => handleChange('country_other', v)}
                />
              )}

              {/* Contact Information */}
              <div className="mt-4 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Your Name <span className="text-gray-400 text-xs">(optional)</span>
                  </label>
                  <div className="relative">
                    <FiUser className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      value={form.contact_name}
                      onChange={(e) => handleChange('contact_name', e.target.value)}
                      className="w-full pl-10 border border-gray-300 rounded-lg p-3 focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20"
                      placeholder="Enter your full name"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Phone <span className="text-gray-400 text-xs">(optional)</span>
                    </label>
                    <div className="relative">
                      <FiPhone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        type="tel"
                        value={form.contact_phone}
                        onChange={(e) => handleChange('contact_phone', e.target.value)}
                        className="w-full pl-10 border border-gray-300 rounded-lg p-3 focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20"
                        placeholder="+1 234 567 8900"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Email <span className="text-gray-400 text-xs">(optional)</span>
                    </label>
                    <div className="relative">
                      <FiMail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        type="email"
                        value={form.contact_email}
                        onChange={(e) => handleChange('contact_email', e.target.value)}
                        className="w-full pl-10 border border-gray-300 rounded-lg p-3 focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20"
                        placeholder="you@example.com"
                      />
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Additional Comments
                  </label>
                  <div className="relative">
                    <FiMessageCircle className="absolute left-3 top-3 text-gray-400" />
                    <textarea
                      value={form.additional_comment}
                      onChange={(e) => handleChange('additional_comment', e.target.value)}
                      className="w-full pl-10 border border-gray-300 rounded-lg p-3 focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20"
                      rows="3"
                      placeholder="Anything else you would like to share?"
                      maxLength={500}
                    />
                  </div>
                  <div className="text-right text-xs text-gray-400 mt-1">
                    {form.additional_comment.length}/500
                  </div>
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              className="w-full bg-gradient-to-r from-brand-primary to-brand-gold text-white py-4 rounded-xl font-semibold hover:shadow-lg transition flex items-center justify-center gap-2 text-lg"
            >
              <FiSend /> Submit Feedback
            </button>
          </form>

          <div className="mt-8 text-center text-sm text-gray-500">
            <p>
              We value your privacy. Your data will only be used to improve our
              services.
            </p>
          </div>
        </div>
      </div>

      {/* ============================================================
          GLOBAL STYLES
          ============================================================ */}
      <style jsx global>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }
        @keyframes shake {
          0%,
          100% {
            transform: translateX(0);
          }
          10%,
          30%,
          50%,
          70%,
          90% {
            transform: translateX(-5px);
          }
          20%,
          40%,
          60%,
          80% {
            transform: translateX(5px);
          }
        }
        @keyframes bounce {
          0%,
          100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(-15px);
          }
        }
        .animate-fadeInUp {
          animation: fadeInUp 0.5s ease-out;
        }
        .animate-fadeIn {
          animation: fadeIn 0.4s ease-out;
        }
        .animate-shake {
          animation: shake 0.5s ease-in-out;
        }
        .animate-bounce {
          animation: bounce 1s infinite;
        }
      `}</style>
    </div>
  );
}