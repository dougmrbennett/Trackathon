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
        <div className="w-8 h-8 border-4 border-navy-700 border-t-green-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="text-center py-20">
        <div className="text-5xl mb-3">🔒</div>
        <h2 className="text-xl font-bold text-white mb-2">List not found</h2>
        <p className="text-gray-400 text-sm mb-4">This list is either private or doesn't exist.</p>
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
        <div className="flex items-center gap-2 text-sm text-gray-500 mb-3">
          <span>Tracked by</span>
          <Link to={`/user/${list.owner_username}`} className="text-green-400 hover:text-green-300 font-medium">
            @{list.owner_username}
          </Link>
          <span>•</span>
          <span>Read-only view</span>
        </div>

        <div className="flex items-center gap-2 mb-1">
          <CategoryBadge category={list.category} />
        </div>
        <h1 className="text-2xl font-bold text-white">{list.name}</h1>
        {list.description && <p className="text-gray-400 text-sm mt-1">{list.description}</p>}

        <div className="mt-4">
          <ProgressBar visited={visitedCount} total={list.item_count} />
        </div>
      </div>

      {/* CTA for non-users */}
      {!user && (
        <div className="bg-green-900/20 border border-green-700/40 rounded-xl p-4 mb-5 flex items-center justify-between gap-4">
          <p className="text-sm text-gray-300">Want to track this yourself?</p>
          <Link to="/register" className="btn-primary text-sm py-1.5 flex-shrink-0">Get Started Free</Link>
        </div>
      )}

      {/* View toggle */}
      <div className="flex gap-4 mb-4">
        <div className="flex bg-navy-900 border border-navy-700 rounded-lg p-1 gap-1">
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
                item.visited ? 'bg-green-900/10 border-green-900/30' : 'bg-navy-900/50 border-navy-700'
              }`}
            >
              <div className={`w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${
                item.visited ? 'bg-green-500 border-green-500' : 'border-gray-600'
              }`}>
                {item.visited && (
                  <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`text-sm font-medium ${item.visited ? 'text-white' : 'text-gray-300'}`}>
                    {item.name}
                  </span>
                  {(item.city || item.country) && (
                    <span className="text-xs text-gray-500">{[item.city, item.country].filter(Boolean).join(', ')}</span>
                  )}
                </div>
                {item.notes && <p className="text-xs text-gray-400 mt-0.5 truncate">{item.notes}</p>}
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                {item.rating && <StarRating value={item.rating} readonly />}
                {item.visited_at && (
                  <span className="text-xs text-gray-500">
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
        active ? 'bg-navy-700 text-white' : 'text-gray-400 hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}
