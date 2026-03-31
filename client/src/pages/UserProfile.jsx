import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import CategoryBadge from '../components/CategoryBadge';
import ProgressBar from '../components/ProgressBar';

export default function UserProfile() {
  const { username } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    fetch(`/api/users/${username}`, { credentials: 'include' })
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(d => { setData(d); setLoading(false); })
      .catch(() => { setNotFound(true); setLoading(false); });
  }, [username]);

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
        <div className="text-5xl mb-3">👤</div>
        <h2 className="text-xl font-bold text-[#1A1A1A] mb-2">User not found</h2>
        <p className="text-[#6B6B6B] text-sm">The user <span className="text-[#1A1A1A] font-medium">@{username}</span> doesn't exist.</p>
      </div>
    );
  }

  const { user, lists } = data;
  const joinDate = new Date(user.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <div className="max-w-2xl mx-auto">
      {/* Profile header */}
      <div className="card mb-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 bg-black rounded-2xl flex items-center justify-center text-2xl font-bold text-white flex-shrink-0">
            {username[0].toUpperCase()}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#1A1A1A]">@{username}</h1>
            <p className="text-[#6B6B6B] text-sm mt-0.5">Member since {joinDate}</p>
            <p className="text-[#6B6B6B] text-sm mt-1">
              {lists.length} public {lists.length === 1 ? 'list' : 'lists'}
            </p>
          </div>
        </div>
      </div>

      {/* Lists */}
      {lists.length === 0 ? (
        <div className="text-center py-12">
          <div className="text-4xl mb-3">🔒</div>
          <p className="text-[#6B6B6B]">No public lists yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-[#1A1A1A] mb-3">Public Lists</h2>
          {lists.map(list => (
            <Link key={list.id} to={`/shared/${list.id}`} className="card block hover:border-[#1A1A1A] transition-colors">
              <div className="flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <CategoryBadge category={list.category} />
                  </div>
                  <h3 className="font-semibold text-[#1A1A1A]">{list.name}</h3>
                  <div className="mt-2">
                    <ProgressBar visited={list.visited_count} total={list.item_count} />
                  </div>
                </div>
                <svg className="w-5 h-5 text-[#D1D5DB] flex-shrink-0 mt-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
