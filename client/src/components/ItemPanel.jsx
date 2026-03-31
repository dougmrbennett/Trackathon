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

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/lists/my/${listId}/items/${item.id}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      if (!res.ok) throw new Error('Failed to save');
      onUpdate({ ...item, ...form, visited: true, user_item_id: 1 });
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleUnmark = async () => {
    setSaving(true);
    try {
      await fetch(`/api/lists/my/${listId}/items/${item.id}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      onUpdate({ ...item, visited: false, visited_at: null, notes: null, rating: null, user_item_id: null });
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      <div className="w-full max-w-md h-full bg-white border-l border-[#E5E5E5] shadow-subtle overflow-y-auto" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-[#E5E5E5]">
          <div className="pr-4">
            <h2 className="text-lg font-bold text-[#1A1A1A]">{item.name}</h2>
            {(item.city || item.country) && (
              <p className="text-sm text-[#6B6B6B] mt-0.5">
                {[item.city, item.country].filter(Boolean).join(', ')}
              </p>
            )}
            {item.tags?.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {item.tags.map(tag => (
                  <span key={tag} className="text-xs bg-[#F7F7F7] text-[#6B6B6B] px-2 py-0.5 rounded-full border border-[#E5E5E5]">{tag}</span>
                ))}
              </div>
            )}
          </div>
          <button onClick={onClose} className="text-[#6B6B6B] hover:text-[#1A1A1A] p-1 rounded">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Status */}
        <div className="px-5 pt-4">
          <div className={`flex items-center gap-2 text-sm font-medium mb-4 ${item.visited ? 'text-[#22C55E]' : 'text-[#6B6B6B]'}`}>
            <div className={`w-2 h-2 rounded-full ${item.visited ? 'bg-[#22C55E]' : 'bg-[#D1D5DB]'}`} />
            {item.visited ? 'Marked as visited' : 'Not visited yet'}
          </div>
        </div>

        {/* Form */}
        <div className="px-5 space-y-4">
          <div>
            <label className="text-sm text-[#6B6B6B] block mb-1.5">Date Visited</label>
            <input
              type="date"
              className="input"
              value={form.visited_at || ''}
              onChange={e => setForm(f => ({ ...f, visited_at: e.target.value }))}
            />
          </div>

          <div>
            <label className="text-sm text-[#6B6B6B] block mb-1.5">Would Recommend</label>
            <StarRating value={form.rating} onChange={r => setForm(f => ({ ...f, rating: r }))} />
          </div>

          <div>
            <label className="text-sm text-[#6B6B6B] block mb-1.5">Notes</label>
            <textarea
              className="input h-28 resize-none"
              placeholder="Add your thoughts, memories, tips..."
              value={form.notes}
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
            />
          </div>

          {error && <p className="text-[#EF4444] text-sm">{error}</p>}

          <div className="flex gap-2 pb-5">
            <button onClick={handleSave} disabled={saving} className="btn-primary flex-1">
              {saving ? 'Saving…' : item.visited ? 'Update Visit' : 'Mark as Visited'}
            </button>
            {item.visited && (
              <button onClick={handleUnmark} disabled={saving} className="btn-secondary text-[#EF4444] border-[#EF4444] hover:bg-red-50">
                Unmark
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
