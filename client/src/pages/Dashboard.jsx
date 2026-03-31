import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import CategoryBadge from '../components/CategoryBadge';
import ProgressBar from '../components/ProgressBar';

export default function Dashboard() {
  const { user } = useAuth();
  const [lists, setLists] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetch('/api/lists/my', { credentials: 'include' })
      .then(r => r.json())
      .then(data => { setLists(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-4 border-[#E5E5E5] border-t-black rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[#1A1A1A]">My Tracking Lists</h1>
          <p className="text-[#6B6B6B] text-sm mt-0.5">
            Welcome back, <span className="text-[#1A1A1A] font-medium">{user.username}</span>
          </p>
        </div>
        <Link to="/new" className="btn-primary flex items-center gap-2">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Track Something New
        </Link>
      </div>

      {/* Empty state */}
      {lists.length === 0 && (
        <div className="text-center py-20">
          <div className="text-6xl mb-4">🗺️</div>
          <h2 className="text-xl font-bold text-[#1A1A1A] mb-2">No lists yet</h2>
          <p className="text-[#6B6B6B] mb-6 max-w-sm mx-auto">
            Start tracking something you love — countries, restaurants, national parks, concerts, and more.
          </p>
          <div className="flex gap-3 justify-center">
            <Link to="/new" className="btn-primary">
              + Create with AI
            </Link>
            <Link to="/browse" className="btn-secondary">
              Browse Existing Lists
            </Link>
          </div>
        </div>
      )}

      {/* Lists grid */}
      {lists.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {lists.map(list => (
            <ListCard key={list.id} list={list} onClick={() => navigate(`/lists/${list.id}`)} />
          ))}
          {/* Add new card */}
          <Link
            to="/new"
            className="border-2 border-dashed border-[#E5E5E5] rounded-lg p-5 flex flex-col items-center justify-center gap-2 text-[#6B6B6B] hover:border-black hover:text-[#1A1A1A] transition-all min-h-[160px] group"
          >
            <div className="w-10 h-10 rounded-full border-2 border-current flex items-center justify-center group-hover:scale-110 transition-transform">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </div>
            <span className="text-sm font-medium">Track Something New</span>
          </Link>
        </div>
      )}
    </div>
  );
}

function ListCard({ list, onClick }) {
  const lastActivity = list.last_activity
    ? new Date(list.last_activity).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : null;

  return (
    <div
      onClick={onClick}
      className="card cursor-pointer hover:border-[#1A1A1A] hover:shadow-subtle transition-all"
    >
      <div className="flex items-start justify-between mb-3">
        <CategoryBadge category={list.category} />
        {list.is_public ? (
          <span className="text-xs text-[#22C55E] flex items-center gap-1">
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945" />
            </svg>
            Public
          </span>
        ) : null}
      </div>

      <h3 className="font-semibold text-[#1A1A1A] mb-1 line-clamp-2">{list.name}</h3>

      <div className="mt-3">
        <ProgressBar visited={list.visited_count || 0} total={list.item_count || 0} />
      </div>

      {lastActivity && (
        <p className="text-xs text-[#6B6B6B] mt-3">Last activity {lastActivity}</p>
      )}
    </div>
  );
}
