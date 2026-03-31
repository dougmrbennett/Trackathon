import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import CategoryBadge from '../components/CategoryBadge';
import ProgressBar from '../components/ProgressBar';
import StarRating from '../components/StarRating';
import MapView from '../components/MapView';
import { useAuth } from '../contexts/AuthContext';

export default function PublicList() {
  const { id } = useParams();
  const { user } = useAuth();
  const [list, setList] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [view, setView] = useState('list');

  useEffect(() => {
    fetch(`/api/lists/public/${id}`, { credentials: 'include' })
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(d => { setList(d); setLoading(false); })
      .catch(() => { setNotFound(true); setLoading(false); });
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-4 border-[#E5E5E5] border-t-black rounded-full animate-spin" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="text-center py-20">
        <div className="text-5xl mb-3">🔒</div>
        <h2 className="text-xl font-bold text-[#1A1A1A] mb-2">List not found</h2>
        <p className="text-[#6B6B6B] text-sm mb-4">This list is either private or doesn't exist.</p>
        <Link to="/browse" className="btn-primary">Browse Public Lists</Link>
      </div>
    );
  }

  const visitedCount = list.items.filter(i => i.visited).length;
  const hasMapData = list.items.some(i => i.lat && i.lng);

  return (
    <div>
      {/* Header */}
      <div className="mb-5">
        <div className="flex items-center gap-2 text-sm text-[#6B6B6B] mb-3">
          <span>Tracked by</span>
          <Link to={`/user/${list.owner_username}`} className="text-[#1A1A1A] hover:text-[#6B6B6B] font-medium underline">
            @{list.owner_username}
          </Link>
          <span>•</span>
          <span>Read-only view</span>
        </div>

        <div className="flex items-center gap-2 mb-1">
          <CategoryBadge category={list.category} />
        </div>
        <h1 className="text-2xl font-bold text-[#1A1A1A]">{list.name}</h1>
        {list.description && <p className="text-[#6B6B6B] text-sm mt-1">{list.description}</p>}

        <div className="mt-4">
          <ProgressBar visited={visitedCount} total={list.item_count} />
        </div>
      </div>

      {/* CTA for non-users */}
      {!user && (
        <div className="bg-[#F7F7F7] border border-[#E5E5E5] rounded-lg p-4 mb-5 flex items-center justify-between gap-4">
          <p className="text-sm text-[#1A1A1A]">Want to track this yourself?</p>
          <Link to="/register" className="btn-primary text-sm py-1.5 flex-shrink-0">Get Started Free</Link>
        </div>
      )}

      {/* View toggle */}
      <div className="flex gap-4 mb-4">
        <div className="flex bg-[#F7F7F7] border border-[#E5E5E5] rounded-lg p-1 gap-1">
          <ViewTab active={view === 'list'} onClick={() => setView('list')}>List</ViewTab>
          {hasMapData && <ViewTab active={view === 'map'} onClick={() => setView('map')}>Map</ViewTab>}
        </div>
      </div>

      {view === 'list' && (
        <div className="space-y-1">
          {list.items.map(item => (
            <div
              key={item.id}
              className={`flex items-center gap-3 p-3 rounded-lg border ${
                item.visited ? 'bg-green-50 border-green-200' : 'bg-white border-[#E5E5E5]'
              }`}
            >
              <div className={`w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${
                item.visited ? 'bg-[#22C55E] border-[#22C55E]' : 'border-[#D1D5DB]'
              }`}>
                {item.visited && (
                  <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`text-sm font-medium ${item.visited ? 'text-[#1A1A1A]' : 'text-[#6B6B6B]'}`}>
                    {item.name}
                  </span>
                  {(item.city || item.country) && (
                    <span className="text-xs text-[#6B6B6B]">{[item.city, item.country].filter(Boolean).join(', ')}</span>
                  )}
                </div>
                {item.notes && <p className="text-xs text-[#6B6B6B] mt-0.5 truncate">{item.notes}</p>}
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                {item.rating && <StarRating value={item.rating} readonly />}
                {item.visited_at && (
                  <span className="text-xs text-[#6B6B6B]">
                    {new Date(item.visited_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {view === 'map' && hasMapData && (
        <MapView items={list.items} />
      )}
    </div>
  );
}

function ViewTab({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
        active ? 'bg-white text-[#1A1A1A] shadow-subtle' : 'text-[#6B6B6B] hover:text-[#1A1A1A]'
      }`}
    >
      {children}
    </button>
  );
}
