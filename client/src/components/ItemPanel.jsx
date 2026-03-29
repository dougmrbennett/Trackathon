import React, { useState, useEffect } from 'react';
import StarRating from './StarRating';

export default function ItemPanel({ item, listId, onClose, onUpdate }) {
  const [form, setForm] = useState({
    visited_at: item.visited_at ? item.visited_at.split('T')[0] : new Date().toISOString().split('T')[0],
    notes: item.notes || '',
    rating: item.rating || null
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setForm({
      visited_at: item.visited_at ? item.visited_at.split('T')[0] : new Date().toISOString().split('T')[0],
      notes: item.notes || '',
      rating: item.rating || null
    });
  }, [item.id]);

  const saveUrl = item.isCustom
    ? `/api/lists/my/${listId}/custom-items/${item.id}`
    : `/api/lists/my/${listId}/items/${item.id}`;

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      const res = await fetch(saveUrl, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      if (!res.ok) throw new Error('Failed to save');
      onUpdate({ ...item, ...form, visited: true, user_item_id: item.isCustom ? item.id : 1 });
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleUnmark = async () => {
    setSaving(true);
    try {
      if (item.isCustom) {
        await fetch(`/api/lists/my/${listId}/custom-items/${item.id}/visit`, {
          method: 'DELETE',
          credentials: 'include'
        });
      } else {
        await fetch(`/api/lists/my/${listId}/items/${item.id}`, {
          method: 'DELETE',
          credentials: 'include'
        });
      }
      onUpdate({ ...item, visited: false, visited_at: null, notes: null, rating: null, user_item_id: null });
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      <div className="w-full max-w-md h-full bg-navy-900 border-l border-navy-700 shadow-2xl overflow-y-auto" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-navy-700">
          <div className="pr-4">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-white">{item.name}</h2>
              {item.isCustom && (
                <span className="text-xs bg-blue-900/50 text-blue-300 border border-blue-700/50 px-2 py-0.5 rounded-full">
                  Personal
                </span>
              )}
            </div>
            {(item.city || item.country) && (
              <p className="text-sm text-gray-400 mt-0.5">
                {[item.city, item.country].filter(Boolean).join(', ')}
              </p>
            )}
            {item.tags?.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {item.tags.map(tag => (
                  <span key={tag} className="text-xs bg-navy-700 text-gray-300 px-2 py-0.5 rounded-full">{tag}</span>
                ))}
              </div>
            )}
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white p-1 rounded">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Status */}
        <div className="px-5 pt-4">
          <div className={`flex items-center gap-2 text-sm font-medium mb-4 ${item.visited ? 'text-green-400' : 'text-gray-500'}`}>
            <div className={`w-2 h-2 rounded-full ${item.visited ? 'bg-green-400' : 'bg-gray-600'}`} />
            {item.visited ? 'Marked as visited' : 'Not visited yet'}
          </div>
        </div>

        {/* Form */}
        <div className="px-5 space-y-4">
          <div>
            <label className="text-sm text-gray-400 block mb-1.5">Date Visited</label>
            <input
              type="date"
              className="input"
              value={form.visited_at || ''}
              onChange={e => setForm(f => ({ ...f, visited_at: e.target.value }))}
            />
          </div>

          <div>
            <label className="text-sm text-gray-400 block mb-1.5">Would Recommend</label>
            <StarRating value={form.rating} onChange={r => setForm(f => ({ ...f, rating: r }))} />
          </div>

          <div>
            <label className="text-sm text-gray-400 block mb-1.5">Notes</label>
            <textarea
              className="input h-28 resize-none"
              placeholder="Add your thoughts, memories, tips..."
              value={form.notes}
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
            />
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <div className="flex gap-2 pb-5">
            <button onClick={handleSave} disabled={saving} className="btn-primary flex-1">
              {saving ? 'Saving…' : item.visited ? 'Update Visit' : 'Mark as Visited'}
            </button>
            {item.visited && (
              <button onClick={handleUnmark} disabled={saving} className="btn-secondary text-red-400 hover:text-red-300">
                Unmark
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
