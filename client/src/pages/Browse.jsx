import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import CategoryBadge from '../components/CategoryBadge';

const CATEGORIES = [
  { value: 'all', label: 'All' },
  { value: 'geographic', label: '🌍 Geographic' },
  { value: 'food', label: '🍽️ Food' },
  { value: 'culture', label: '🎭 Culture' },
  { value: 'sports', label: '⚽ Sports' },
  { value: 'entertainment', label: '🎬 Entertainment' },
  { value: 'nature', label: '🌿 Nature' },
  { value: 'history', label: '🏛️ History' },
  { value: 'other', label: '📌 Other' }
];

export default function Browse() {
  const [lists, setLists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('popular');
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams({ sort });
    if (search) params.set('q', search);
    if (category !== 'all') params.set('category', category);

    setLoading(true);
    fetch(`/api/lists/master?${params}`, { credentials: 'include' })
      .then(r => r.json())
      .then(data => { setLists(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [search, category, sort]);

  const handleTrack = async (masterListId, e) => {
    e.stopPropagation();
    if (!user) { navigate('/login'); return; }
    const res = await fetch(`/api/lists/track/${masterListId}`, {
      method: 'POST',
      credentials: 'include'
    });
    const data = await res.json();
    navigate(`/lists/${data.userListId}`);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[#1A1A1A]">Browse Lists</h1>
          <p className="text-[#6B6B6B] text-sm mt-0.5">Explore AI-generated tracking lists from the community</p>
        </div>
        {user && (
          <Link to="/new" className="btn-primary flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Create New
          </Link>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <input
          type="text"
          className="input flex-1"
          placeholder="Search lists…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select className="input sm:w-40" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="popular">Most Popular</option>
          <option value="newest">Newest</option>
          <option value="name">A-Z</option>
        </select>
      </div>

      {/* Category pills */}
      <div className="flex flex-wrap gap-2 mb-5">
        {CATEGORIES.map(cat => (
          <button
            key={cat.value}
            onClick={() => setCategory(cat.value)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors border ${
              category === cat.value
                ? 'bg-black border-black text-white'
                : 'bg-white border-[#E5E5E5] text-[#6B6B6B] hover:text-[#1A1A1A] hover:border-[#1A1A1A]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-8 h-8 border-4 border-[#E5E5E5] border-t-black rounded-full animate-spin" />
        </div>
      ) : lists.length === 0 ? (
        <div className="text-center py-16">
          <div className="text-5xl mb-3">🔍</div>
          <h2 className="text-lg font-semibold text-[#1A1A1A] mb-1">No lists found</h2>
          <p className="text-[#6B6B6B] text-sm mb-4">Try adjusting your search or create a new list.</p>
          {user && <Link to="/new" className="btn-primary">Create with AI</Link>}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {lists.map(list => (
            <MasterListCard key={list.id} list={list} onTrack={handleTrack} />
          ))}
        </div>
      )}
    </div>
  );
}

function MasterListCard({ list, onTrack }) {
  return (
    <div className="card flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <CategoryBadge category={list.category} />
        <span className="text-xs text-[#6B6B6B] flex-shrink-0">{list.item_count} items</span>
      </div>

      <div>
        <h3 className="font-semibold text-[#1A1A1A] leading-tight">{list.name}</h3>
        {list.description && (
          <p className="text-sm text-[#6B6B6B] mt-1 line-clamp-2">{list.description}</p>
        )}
      </div>

      <div className="flex items-center justify-between mt-auto pt-2 border-t border-[#E5E5E5]">
        <div className="text-xs text-[#6B6B6B]">
          {list.tracker_count > 0 ? `${list.tracker_count} tracking` : 'Be the first!'}
        </div>
        <button onClick={(e) => onTrack(list.id, e)} className="btn-primary text-sm py-1.5 px-3">
          Start Tracking
        </button>
      </div>
    </div>
  );
}
