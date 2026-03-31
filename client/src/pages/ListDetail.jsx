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

  const hasMapData = list?.items?.some(item => item.lat && item.lng);

  const filteredItems = list?.items?.filter(item => {
    const matchSearch = !search || item.name.toLowerCase().includes(search.toLowerCase()) ||
      (item.country || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.city || '').toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === 'all' || (filter === 'visited' && item.visited) || (filter === 'unvisited' && !item.visited);
    return matchSearch && matchFilter;
  }) || [];

  const visitedCount = list?.items?.filter(i => i.visited).length || 0;

  const handleItemUpdate = useCallback((updatedItem) => {
    setList(prev => ({
      ...prev,
      items: prev.items.map(i => i.id === updatedItem.id ? { ...i, ...updatedItem } : i)
    }));
  }, []);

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
        <div className="w-8 h-8 border-4 border-[#E5E5E5] border-t-black rounded-full animate-spin" />
      </div>
    );
  }

  if (!list) return null;

  return (
    <div>
      {/* Header */}
      <div className="mb-5">
        <button onClick={() => navigate('/dashboard')} className="text-[#6B6B6B] hover:text-[#1A1A1A] text-sm flex items-center gap-1 mb-3 transition-colors">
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
            <h1 className="text-2xl font-bold text-[#1A1A1A]">{list.name}</h1>
            {list.description && <p className="text-[#6B6B6B] text-sm mt-1">{list.description}</p>}
          </div>

          {/* Share toggle */}
          <div className="flex-shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#6B6B6B]">Public</span>
              <button
                onClick={handleTogglePublic}
                className={`relative w-10 h-6 rounded-full transition-colors ${isPublic ? 'bg-[#22C55E]' : 'bg-[#E5E5E5]'}`}
              >
                <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform shadow-subtle ${isPublic ? 'left-5' : 'left-1'}`} />
              </button>
            </div>
            {isPublic && (
              <button onClick={handleCopyLink} className="text-xs text-[#1A1A1A] hover:text-[#6B6B6B] mt-1 block underline">
                Copy link
              </button>
            )}
            {shareMsg && <p className="text-xs text-[#6B6B6B] mt-0.5 max-w-[160px] truncate">{shareMsg}</p>}
          </div>
        </div>

        {/* Progress */}
        <div className="mt-4">
          <ProgressBar visited={visitedCount} total={list.item_count} />
        </div>
      </div>

      {/* View toggle */}
      <div className="flex items-center gap-4 mb-4">
        <div className="flex bg-[#F7F7F7] border border-[#E5E5E5] rounded-lg p-1 gap-1">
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
            <div className="text-center py-12 text-[#6B6B6B]">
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
          onUpdate={(updated) => {
            handleItemUpdate(updated);
            setSelectedItem(updated);
          }}
        />
      )}
    </div>
  );
}

function ViewTab({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
        active ? 'bg-white text-[#1A1A1A] shadow-subtle' : 'text-[#6B6B6B] hover:text-[#1A1A1A]'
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
          ? 'bg-green-50 border-green-200 hover:border-green-300'
          : 'bg-white border-[#E5E5E5] hover:border-[#1A1A1A]'
      }`}
    >
      {/* Checkbox indicator */}
      <div className={`w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${
        item.visited ? 'bg-[#22C55E] border-[#22C55E]' : 'border-[#D1D5DB]'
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
          <span className={`text-sm font-medium ${item.visited ? 'text-[#1A1A1A]' : 'text-[#6B6B6B]'}`}>
            {item.name}
          </span>
          {(item.city || item.country) && (
            <span className="text-xs text-[#6B6B6B]">
              {[item.city, item.country].filter(Boolean).join(', ')}
            </span>
          )}
        </div>
        {item.visited && item.notes && (
          <p className="text-xs text-[#6B6B6B] mt-0.5 truncate">{item.notes}</p>
        )}
      </div>

      {/* Visit metadata */}
      <div className="flex items-center gap-3 flex-shrink-0">
        {item.visited && item.rating && (
          <StarRating value={item.rating} readonly />
        )}
        {item.visited && item.visited_at && (
          <span className="text-xs text-[#6B6B6B]">
            {new Date(item.visited_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </span>
        )}
        <svg className="w-4 h-4 text-[#D1D5DB]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </div>
    </div>
  );
}
