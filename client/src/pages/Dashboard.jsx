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
        <div className="w-8 h-8 border-4 border-navy-700 border-t-green-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">My Tracking Lists</h1>
          <p className="text-gray-400 text-sm mt-0.5">
            Welcome back, <span className="text-green-400">{user.username}</span>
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
          <h2 className="text-xl font-bold text-white mb-2">No lists yet</h2>
          <p className="text-gray-400 mb-6 max-w-sm mx-auto">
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
            className="border-2 border-dashed border-navy-700 rounded-xl p-5 flex flex-col items-center justify-center gap-2 text-gray-500 hover:border-green-500 hover:text-green-400 transition-all min-h-[160px] group"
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
  const pct = list.item_count > 0 ? Math.round((list.visited_count / list.item_count) * 100) : 0;
  const lastActivity = list.last_activity
    ? new Date(list.last_activity).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : null;

  return (
    <div
      onClick={onClick}
      className="card cursor-pointer hover:border-navy-500 hover:shadow-lg hover:shadow-green-900/10 transition-all"
    >
      <div className="flex items-start justify-between mb-3">
        <CategoryBadge category={list.category} />
        {list.is_public ? (
          <span className="text-xs text-green-400 flex items-center gap-1">
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945" />
            </svg>
            Public
          </span>
        ) : null}
      </div>

      <h3 className="font-semibold text-white mb-1 line-clamp-2">{list.name}</h3>

      <div className="mt-3">
        <ProgressBar visited={list.visited_count || 0} total={list.item_count || 0} />
      </div>

      {lastActivity && (
        <p className="text-xs text-gray-500 mt-3">Last activity {lastActivity}</p>
      )}
    </div>
  );
}
