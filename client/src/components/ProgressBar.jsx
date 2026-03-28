import React from 'react';

export default function ProgressBar({ visited, total, showLabel = true }) {
  const pct = total > 0 ? Math.round((visited / total) * 100) : 0;
  return (
    <div>
      {showLabel && (
        <div className="flex justify-between text-xs text-gray-400 mb-1">
          <span>{visited} of {total} completed</span>
          <span className="text-green-400 font-semibold">{pct}%</span>
        </div>
      )}
      <div className="progress-bar">
        <div className="progress-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
