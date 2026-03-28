import React from 'react';

const CATEGORY_CONFIG = {
  geographic: { label: 'Geographic', icon: '🌍', color: 'bg-blue-900/50 text-blue-300 border-blue-700' },
  food: { label: 'Food & Drink', icon: '🍽️', color: 'bg-orange-900/50 text-orange-300 border-orange-700' },
  culture: { label: 'Culture', icon: '🎭', color: 'bg-purple-900/50 text-purple-300 border-purple-700' },
  sports: { label: 'Sports', icon: '⚽', color: 'bg-red-900/50 text-red-300 border-red-700' },
  entertainment: { label: 'Entertainment', icon: '🎬', color: 'bg-pink-900/50 text-pink-300 border-pink-700' },
  nature: { label: 'Nature', icon: '🌿', color: 'bg-green-900/50 text-green-300 border-green-700' },
  history: { label: 'History', icon: '🏛️', color: 'bg-yellow-900/50 text-yellow-300 border-yellow-700' },
  other: { label: 'Other', icon: '📌', color: 'bg-gray-800/50 text-gray-300 border-gray-600' }
};

export function getCategoryConfig(category) {
  return CATEGORY_CONFIG[category] || CATEGORY_CONFIG.other;
}

export default function CategoryBadge({ category, size = 'sm' }) {
  const config = getCategoryConfig(category);
  const sizes = size === 'sm' ? 'text-xs px-2 py-0.5' : 'text-sm px-3 py-1';
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border font-medium ${config.color} ${sizes}`}>
      <span>{config.icon}</span>
      <span>{config.label}</span>
    </span>
  );
}
