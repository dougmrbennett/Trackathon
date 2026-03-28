import React from 'react';

export default function StarRating({ value, onChange, readonly = false }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map(star => (
        <button
          key={star}
          type="button"
          disabled={readonly}
          onClick={() => onChange && onChange(star === value ? null : star)}
          className={`text-xl transition-colors ${readonly ? 'cursor-default' : 'cursor-pointer hover:scale-110'} ${
            star <= (value || 0) ? 'star-filled' : 'star-empty'
          }`}
        >
          ★
        </button>
      ))}
    </div>
  );
}
