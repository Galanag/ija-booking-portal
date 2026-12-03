import React from 'react';

const GRADIENTS = {
  starter: 'from-green-400 to-emerald-600',
  breakfast: 'from-amber-400 to-orange-600',
  'national dish': 'from-red-400 to-rose-700',
  fish: 'from-blue-400 to-cyan-600',
  pasta: 'from-yellow-400 to-amber-600',
  meat: 'from-red-600 to-red-800',
  chicken: 'from-orange-400 to-red-600',
  pizza: 'from-red-500 to-orange-600',
  burger: 'from-yellow-500 to-amber-800',
  sandwich: 'from-teal-400 to-emerald-700',
  juice: 'from-cyan-400 to-blue-500',
  beverage: 'from-blue-400 to-blue-600',
  alcohol: 'from-amber-500 to-yellow-700',
  beer: 'from-amber-500 to-yellow-700',
  wine: 'from-purple-400 to-pink-500',
  whisky: 'from-amber-600 to-orange-800',
  buffett: 'from-indigo-400 to-blue-600',
  buffet: 'from-indigo-400 to-blue-600',
  coffee: 'from-orange-300 to-amber-500',
  tea: 'from-orange-300 to-amber-500',
  hot: 'from-orange-300 to-amber-500',
  extra: 'from-purple-400 to-pink-500',
  activity: 'from-green-500 to-teal-600',
  tent: 'from-green-600 to-emerald-700',
  service: 'from-gray-400 to-gray-600',
  default: 'from-emerald-400 to-teal-600',
};

function getGradientFor(category) {
  const key = (category || '').toLowerCase();
  for (const [prefix, value] of Object.entries(GRADIENTS)) {
    if (key.includes(prefix)) return value;
  }
  return GRADIENTS.default;
}

export default function ProductImage({ category, name, emoji, className = '' }) {
  const gradient = getGradientFor(category);
  const emojiToShow = emoji || '🍽️';

  return (
    <div
      className={`relative w-full aspect-square bg-gradient-to-br ${gradient} flex items-center justify-center overflow-hidden ${className}`}
      aria-label={name}
    >
      <div className="absolute inset-0 bg-black/10" />
      <span className="text-6xl md:text-7xl drop-shadow-lg select-none">{emojiToShow}</span>
      <div className="absolute bottom-0 inset-x-0 bg-black/30 px-2 py-1.5">
        <p className="text-white text-xs md:text-sm font-medium truncate">{name}</p>
      </div>
    </div>
  );
}
