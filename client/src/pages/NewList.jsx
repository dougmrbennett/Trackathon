import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const STEPS = { INPUT: 'input', CHECKING: 'checking', SIMILAR: 'similar', CONFIRMING: 'confirming', GENERATING: 'generating' };

const CATEGORY_OPTIONS = [
  { value: 'geographic', label: '🌍 Geographic' },
  { value: 'food', label: '🍽️ Food & Drink' },
  { value: 'culture', label: '🎭 Culture' },
  { value: 'sports', label: '⚽ Sports' },
  { value: 'entertainment', label: '🎬 Entertainment' },
  { value: 'nature', label: '🌿 Nature' },
  { value: 'history', label: '🏛️ History' },
  { value: 'other', label: '📌 Other' }
];

const FUN_MESSAGES = [
  'AI is building your list…',
  'Consulting the knowledge base…',
  'Crunching data from around the world…',
  'Almost there, assembling items…',
  'Gathering comprehensive information…'
];

export default function NewList() {
  const [step, setStep] = useState(STEPS.INPUT);
  const [goal, setGoal] = useState('');
  const [similarLists, setSimilarLists] = useState([]);
  const [metadata, setMetadata] = useState(null);
  const [funMsg, setFunMsg] = useState(FUN_MESSAGES[0]);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSearch = async () => {
    if (!goal.trim()) return;
    setError('');
    setStep(STEPS.CHECKING);

    try {
      const [similarRes, metaRes] = await Promise.all([
        fetch(`/api/lists/master/search/similar?q=${encodeURIComponent(goal)}`, { credentials: 'include' }),
        fetch('/api/lists/generate/metadata', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ goal })
        })
      ]);

      const similar = await similarRes.json();
      const meta = await metaRes.json();
      setMetadata(meta);
      setSimilarLists(similar);
      setStep(similar.length > 0 ? STEPS.SIMILAR : STEPS.CONFIRMING);
    } catch (e) {
      setError('Something went wrong. Please try again.');
      setStep(STEPS.INPUT);
    }
  };

  const handleTrackExisting = async (masterListId) => {
    const res = await fetch(`/api/lists/track/${masterListId}`, {
      method: 'POST',
      credentials: 'include'
    });
    const data = await res.json();
    navigate(`/lists/${data.userListId}`);
  };

  const handleGenerate = async () => {
    setStep(STEPS.GENERATING);
    let msgIdx = 0;
    const interval = setInterval(() => {
      msgIdx = (msgIdx + 1) % FUN_MESSAGES.length;
      setFunMsg(FUN_MESSAGES[msgIdx]);
    }, 3000);

    try {
      const res = await fetch('/api/lists/generate', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goal, ...metadata })
      });
      const data = await res.json();
      clearInterval(interval);
      if (!res.ok) throw new Error(data.error);

      // Auto-track it
      const trackRes = await fetch(`/api/lists/track/${data.masterList.id}`, {
        method: 'POST',
        credentials: 'include'
      });
      const trackData = await trackRes.json();
      navigate(`/lists/${trackData.userListId}`);
    } catch (e) {
      clearInterval(interval);
      setError(e.message || 'Generation failed. Please try again.');
      setStep(STEPS.CONFIRMING);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#1A1A1A] mb-1">Track Something New</h1>
        <p className="text-[#6B6B6B] text-sm">Describe what you want to track and AI will build the list for you.</p>
      </div>

      {/* Step: INPUT */}
      {step === STEPS.INPUT && (
        <div className="card space-y-4">
          <div>
            <label className="text-sm text-[#6B6B6B] block mb-2">What do you want to track?</label>
            <textarea
              className="input h-24 resize-none text-base"
              placeholder='e.g. "all Michelin starred restaurants in California" or "every country in the world" or "all national parks in the USA"'
              value={goal}
              onChange={e => setGoal(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && e.ctrlKey && handleSearch()}
              autoFocus
            />
            <p className="text-xs text-[#6B6B6B] mt-1">Ctrl+Enter to search</p>
          </div>
          {error && <p className="text-[#EF4444] text-sm">{error}</p>}
          <button onClick={handleSearch} disabled={!goal.trim()} className="btn-primary w-full">
            Find or Create List
          </button>
        </div>
      )}

      {/* Step: CHECKING */}
      {step === STEPS.CHECKING && (
        <div className="card text-center py-10">
          <div className="w-10 h-10 border-4 border-[#E5E5E5] border-t-black rounded-full animate-spin mx-auto mb-4" />
          <p className="text-[#6B6B6B]">Checking existing lists…</p>
        </div>
      )}

      {/* Step: SIMILAR */}
      {step === STEPS.SIMILAR && (
        <div className="space-y-4">
          <div className="card">
            <h2 className="font-semibold text-[#1A1A1A] mb-1">Did you mean one of these?</h2>
            <p className="text-sm text-[#6B6B6B] mb-4">We found existing lists that might match what you're looking for.</p>
            <div className="space-y-3">
              {similarLists.map(list => (
                <div key={list.id} className="flex items-center justify-between p-3 bg-white rounded-lg border border-[#E5E5E5]">
                  <div>
                    <p className="font-medium text-[#1A1A1A] text-sm">{list.name}</p>
                    <p className="text-xs text-[#6B6B6B]">{list.item_count} items • {list.tracker_count} tracking</p>
                  </div>
                  <button onClick={() => handleTrackExisting(list.id)} className="btn-primary text-sm py-1.5 px-3">
                    Start Tracking
                  </button>
                </div>
              ))}
            </div>
          </div>
          <div className="text-center">
            <p className="text-[#6B6B6B] text-sm mb-3">None of these match?</p>
            <button onClick={() => setStep(STEPS.CONFIRMING)} className="btn-secondary">
              Create a New List Instead
            </button>
          </div>
        </div>
      )}

      {/* Step: CONFIRMING */}
      {step === STEPS.CONFIRMING && metadata && (
        <div className="card space-y-5">
          <div>
            <h2 className="font-semibold text-[#1A1A1A] mb-1">Confirm your new list</h2>
            <p className="text-sm text-[#6B6B6B]">AI has suggested the following details. You can edit them before generating.</p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-sm text-[#6B6B6B] block mb-1">List Name</label>
              <input
                className="input"
                value={metadata.name || ''}
                onChange={e => setMetadata(m => ({ ...m, name: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-sm text-[#6B6B6B] block mb-1">Description</label>
              <textarea
                className="input h-20 resize-none"
                value={metadata.description || ''}
                onChange={e => setMetadata(m => ({ ...m, description: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-sm text-[#6B6B6B] block mb-1">Category</label>
              <select
                className="input"
                value={metadata.category || 'other'}
                onChange={e => setMetadata(m => ({ ...m, category: e.target.value }))}
              >
                {CATEGORY_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
          </div>

          {error && <p className="text-[#EF4444] text-sm">{error}</p>}

          <div className="flex gap-3">
            <button onClick={() => setStep(STEPS.INPUT)} className="btn-secondary">
              ← Back
            </button>
            <button onClick={handleGenerate} className="btn-primary flex-1">
              Generate List with AI ✨
            </button>
          </div>
        </div>
      )}

      {/* Step: GENERATING */}
      {step === STEPS.GENERATING && (
        <div className="card text-center py-16">
          <div className="relative w-16 h-16 mx-auto mb-6">
            <div className="absolute inset-0 border-4 border-[#E5E5E5] rounded-full" />
            <div className="absolute inset-0 border-4 border-t-black border-r-gray-400 rounded-full animate-spin" />
            <span className="absolute inset-0 flex items-center justify-center text-2xl">✨</span>
          </div>
          <h2 className="text-lg font-bold text-[#1A1A1A] mb-2">{funMsg}</h2>
          <p className="text-[#6B6B6B] text-sm">This may take 10–30 seconds for large lists.</p>
        </div>
      )}
    </div>
  );
}
