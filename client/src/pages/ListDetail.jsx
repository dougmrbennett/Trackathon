import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import CategoryBadge from '../components/CategoryBadge';
import ProgressBar from '../components/ProgressBar';
import StarRating from '../components/StarRating';
import ItemPanel from '../components/ItemPanel';
import MapView from '../components/MapView';

export default function ListDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [list, setList] = useState(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('list');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [selectedItem, setSelectedItem] = useState(null);
  const [isPublic, setIsPublic] = useState(false);
  const [shareMsg, setShareMsg] = useState('');
  const [geoSuggestions, setGeoSuggestions] = useState(null); // { suggestions, visited_at }

  useEffect(() => {
    fetch(`/api/lists/my/${id}`, { credentials: 'include' })
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(data => {
        setList(data);
        setIsPublic(!!data.is_public);
        setLoading(false);
      })
      .catch(() => { setLoading(false); navigate('/dashboard'); });
  }, [id]);

  const hasMapData = list?.items?.some(item => (item.lat && item.lng) || item.geo_id);

  const filteredItems = list?.items?.filter(item => {
    const matchSearch = !search || item.name.toLowerCase().includes(search.toLowerCase()) ||
      (item.country || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.city || '').toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === 'all' || (filter === 'visited' && item.visited) || (filter === 'unvisited' && !item.visited);
    return matchSearch && matchFilter;
  }) || [];

  const visitedCount = list?.items?.filter(i => i.visited).length || 0;

  const handleItemUpdate = useCallback((updatedItem, suggestions) => {
    setList(prev => ({
      ...prev,
      items: prev.items.map(i => i.id === updatedItem.id ? { ...i, ...updatedItem } : i)
    }));

    // Show geo rollup toast if suggestions returned
    if (suggestions?.length) {
      setGeoSuggestions({ suggestions, visited_at: updatedItem.visited_at });
    }
  }, []);

  const handleAcceptSuggestions = async () => {
    if (!geoSuggestions) return;
    try {
      await fetch('/api/lists/my/bulk-visit', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          suggestions: geoSuggestions.suggestions,
          visited_at: geoSuggestions.visited_at
        })
      });
    } catch (e) {
      console.error('Bulk visit failed:', e);
    }
    setGeoSuggestions(null);
  };

  const handleTogglePublic = async () => {
    const newVal = !isPublic;
    await fetch(`/api/lists/my/${id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_public: newVal })
    });
    setIsPublic(newVal);
    if (newVal) {
      setShareMsg(`Shareable link: ${window.location.origin}/shared/${id}`);
    } else {
      setShareMsg('');
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(`${window.location.origin}/shared/${id}`);
    setShareMsg('Link copied!');
    setTimeout(() => setShareMsg(isPublic ? `Shareable link: ${window.location.origin}/shared/${id}` : ''), 2000);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-4 border-navy-700 border-t-green-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (!list) return null;

  return (
    <div>
      {/* Geo rollup toast */}
      {geoSuggestions && (
        <GeoSuggestionToast
          suggestions={geoSuggestions.suggestions}
          onAccept={handleAcceptSuggestions}
          onDismiss={() => setGeoSuggestions(null)}
        />
      )}

      {/* Header */}
      <div className="mb-5">
        <button onClick={() => navigate('/dashboard')} className="text-gray-400 hover:text-white text-sm flex items-center gap-1 mb-3">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Dashboard
        </button>

        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <CategoryBadge category={list.category} />
            </div>
            <h1 className="text-2xl font-bold text-white">{list.name}</h1>
            {list.description && <p className="text-gray-400 text-sm mt-1">{list.description}</p>}
          </div>

          {/* Share toggle */}
          <div className="flex-shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-400">Public</span>
              <button
                onClick={handleTogglePublic}
                className={`relative w-10 h-6 rounded-full transition-colors ${isPublic ? 'bg-green-500' : 'bg-navy-700'}`}
              >
                <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${isPublic ? 'left-5' : 'left-1'}`} />
              </button>
            </div>
            {isPublic && (
              <button onClick={handleCopyLink} className="text-xs text-green-400 hover:text-green-300 mt-1 block">
                Copy link
              </button>
            )}
            {shareMsg && <p className="text-xs text-gray-400 mt-0.5 max-w-[160px] truncate">{shareMsg}</p>}
          </div>
        </div>

        {/* Progress */}
        <div className="mt-4">
          <ProgressBar visited={visitedCount} total={list.item_count} />
        </div>
      </div>

      {/* View toggle */}
      <div className="flex items-center gap-4 mb-4">
        <div className="flex bg-navy-900 border border-navy-700 rounded-lg p-1 gap-1">
          <ViewTab active={view === 'list'} onClick={() => setView('list')}>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
            </svg>
            List
          </ViewTab>
          {hasMapData && (
            <ViewTab active={view === 'map'} onClick={() => setView('map')}>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
              </svg>
              Map
            </ViewTab>
          )}
        </div>

        {/* Filters */}
        {view === 'list' && (
          <div className="flex gap-2 ml-auto flex-wrap">
            <input
              type="text"
              className="input max-w-[200px] py-1.5 text-sm"
              placeholder="Search items…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            <select
              className="input py-1.5 text-sm max-w-[130px]"
              value={filter}
              onChange={e => setFilter(e.target.value)}
            >
              <option value="all">All items</option>
              <option value="visited">Visited</option>
              <option value="unvisited">Not visited</option>
            </select>
          </div>
        )}
      </div>

      {/* List view */}
      {view === 'list' && (
        <div className="space-y-1">
          {filteredItems.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              {search || filter !== 'all' ? 'No items match your filters.' : 'No items in this list.'}
            </div>
          )}
          {filteredItems.map(item => (
            <ItemRow
              key={item.id}
              item={item}
              onClick={() => setSelectedItem(item)}
            />
          ))}
        </div>
      )}

      {/* Map view */}
      {view === 'map' && hasMapData && (
        <MapView items={list.items} onItemClick={setSelectedItem} />
      )}

      {/* Item side panel */}
      {selectedItem && (
        <ItemPanel
          item={selectedItem}
          listId={id}
          onClose={() => setSelectedItem(null)}
          onUpdate={(updated, suggestions) => {
            handleItemUpdate(updated, suggestions);
            setSelectedItem(updated);
          }}
        />
      )}
    </div>
  );
}

// ── Geo Suggestion Toast ──────────────────────────────────────────────────────

function GeoSuggestionToast({ suggestions, onAccept, onDismiss }) {
  // Group suggestions into a readable string: "California (US States), USA (Countries)"
  const summary = suggestions
    .slice(0, 3)
    .map(s => `${s.itemName} in "${s.listName}"`)
    .join(', ');
  const overflow = suggestions.length > 3 ? ` and ${suggestions.length - 3} more` : '';

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-full max-w-lg px-4">
      <div className="bg-navy-800 border border-green-700/50 rounded-xl shadow-2xl p-4 flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-full bg-green-900/50 flex items-center justify-center flex-shrink-0 mt-0.5">
            <svg className="w-4 h-4 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <div>
            <p className="text-white text-sm font-medium">You also visited {summary}{overflow}</p>
            <p className="text-gray-400 text-xs mt-0.5">Add to your other lists?</p>
          </div>
        </div>
        <div className="flex gap-2 justify-end">
          <button
            onClick={onDismiss}
            className="px-3 py-1.5 text-xs text-gray-400 hover:text-white rounded-lg hover:bg-navy-700 transition-colors"
          >
            Dismiss
          </button>
          <button
            onClick={onAccept}
            className="px-4 py-1.5 text-xs bg-green-600 hover:bg-green-500 text-white rounded-lg font-medium transition-colors"
          >
            Yes, add all
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function ViewTab({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
        active ? 'bg-navy-700 text-white' : 'text-gray-400 hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}

function ItemRow({ item, onClick }) {
  return (
    <div
      onClick={onClick}
      className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors border ${
        item.visited
          ? 'bg-green-900/10 border-green-900/30 hover:border-green-700/50'
          : 'bg-navy-900/50 border-navy-700 hover:border-navy-500'
      }`}
    >
      {/* Checkbox indicator */}
      <div className={`w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${
        item.visited ? 'bg-green-500 border-green-500' : 'border-gray-600'
      }`}>
        {item.visited && (
          <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
          </svg>
        )}
      </div>

      {/* Item info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className={`text-sm font-medium ${item.visited ? 'text-white' : 'text-gray-300'}`}>
            {item.name}
          </span>
          {(item.city || item.country) && (
            <span className="text-xs text-gray-500">
              {[item.city, item.country].filter(Boolean).join(', ')}
            </span>
          )}
        </div>
        {item.visited && item.notes && (
          <p className="text-xs text-gray-400 mt-0.5 truncate">{item.notes}</p>
        )}
      </div>

      {/* Visit metadata */}
      <div className="flex items-center gap-3 flex-shrink-0">
        {item.visited && item.rating && (
          <StarRating value={item.rating} readonly />
        )}
        {item.visited && item.visited_at && (
          <span className="text-xs text-gray-500">
            {new Date(item.visited_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </span>
        )}
        <svg className="w-4 h-4 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </div>
    </div>
  );
}
