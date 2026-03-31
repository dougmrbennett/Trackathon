import React from 'react';

const CATEGORY_CONFIG = {
  geographic: { label: 'Geographic', icon: '🌍', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  food: { label: 'Food & Drink', icon: '🍽️', color: 'bg-orange-50 text-orange-700 border-orange-200' },
  culture: { label: 'Culture', icon: '🎭', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  sports: { label: 'Sports', icon: '⚽', color: 'bg-red-50 text-red-700 border-red-200' },
  entertainment: { label: 'Entertainment', icon: '🎬', color: 'bg-pink-50 text-pink-700 border-pink-200' },
  nature: { label: 'Nature', icon: '🌿', color: 'bg-green-50 text-green-700 border-green-200' },
  history: { label: 'History', icon: '🏛️', color: 'bg-yellow-50 text-yellow-700 border-yellow-200' },
  other: { label: 'Other', icon: '📌', color: 'bg-gray-100 text-gray-600 border-gray-200' }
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
