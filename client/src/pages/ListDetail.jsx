import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import CategoryBadge from '../components/CategoryBadge';
import ProgressBar from '../components/ProgressBar';
import StarRating from '../components/StarRating';
import ItemPanel from '../components/ItemPanel';
import MapView from '../components/MapView';

export default function ListDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [list, setList] = useState(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('list');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [selectedItem, setSelectedItem] = useState(null);
  const [isPublic, setIsPublic] = useState(false);
  const [shareMsg, setShareMsg] = useState('');

  // Edit mode state
  const [editMode, setEditMode] = useState(false);
  const [newItem, setNewItem] = useState({ name: '', lat: '', lng: '', country: '', city: '' });
  const [savingItem, setSavingItem] = useState(false);
  const [publishModal, setPublishModal] = useState(false);
  const [publishName, setPublishName] = useState('');
  const [publishing, setPublishing] = useState(false);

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

  const isCreator = user?.id === list?.creator_user_id;

  // All items to display, merging master + custom, respecting hidden state
  const allDisplayItems = useMemo(() => {
    if (!list) return [];
    const masterItems = list.items || [];
    const customItems = (list.custom_items || []).map(i => ({ ...i, isCustom: true }));

    if (editMode && !isCreator) {
      // In edit mode for non-creator: show all master items (including hidden) + custom
      return [...masterItems, ...customItems];
    }
    if (!isCreator) {
      // Normal view for non-creator: hide hidden items, show custom items
      return [...masterItems.filter(i => !i.is_hidden), ...customItems];
    }
    // Creator sees all master items only
    return masterItems;
  }, [list, editMode, isCreator]);

  const hasMapData = allDisplayItems.some(i => i.lat && i.lng);

  const filteredItems = allDisplayItems.filter(item => {
    if (editMode) return true;
    const matchSearch = !search ||
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      (item.country || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.city || '').toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === 'all' ||
      (filter === 'visited' && item.visited) ||
      (filter === 'unvisited' && !item.visited);
    return matchSearch && matchFilter;
  });

  // Counts that reflect the user's effective view
  const effectiveTotal = isCreator
    ? (list?.item_count || 0)
    : (list?.items?.filter(i => !i.is_hidden).length || 0) + (list?.custom_items?.length || 0);

  const visitedCount = isCreator
    ? (list?.items?.filter(i => i.visited).length || 0)
    : [
        ...(list?.items?.filter(i => !i.is_hidden && i.visited) || []),
        ...(list?.custom_items?.filter(i => i.visited) || [])
      ].length;

  const handleItemUpdate = useCallback((updatedItem) => {
    if (updatedItem.isCustom) {
      setList(prev => ({
        ...prev,
        custom_items: prev.custom_items.map(i => i.id === updatedItem.id ? { ...i, ...updatedItem } : i)
      }));
    } else {
      setList(prev => ({
        ...prev,
        items: prev.items.map(i => i.id === updatedItem.id ? { ...i, ...updatedItem } : i)
      }));
    }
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

  // Edit mode: add item
  const handleAddItem = async () => {
    if (!newItem.name.trim()) return;
    setSavingItem(true);
    try {
      const endpoint = isCreator
        ? `/api/lists/my/${id}/master-items`
        : `/api/lists/my/${id}/custom-items`;
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newItem.name.trim(),
          lat: newItem.lat ? parseFloat(newItem.lat) : null,
          lng: newItem.lng ? parseFloat(newItem.lng) : null,
          country: newItem.country || null,
          city: newItem.city || null,
        })
      });
      if (!res.ok) throw new Error('Failed to add item');
      const added = await res.json();
      if (isCreator) {
        setList(prev => ({
          ...prev,
          items: [...prev.items, { ...added, visited: false, is_hidden: false }],
          item_count: prev.item_count + 1
        }));
      } else {
        setList(prev => ({
          ...prev,
          custom_items: [...(prev.custom_items || []), { ...added, isCustom: true }]
        }));
      }
      setNewItem({ name: '', lat: '', lng: '', country: '', city: '' });
    } catch (e) {
      console.error(e);
    } finally {
      setSavingItem(false);
    }
  };

  // Edit mode: delete/hide item
  const handleDeleteItem = async (item) => {
    if (item.isCustom) {
      await fetch(`/api/lists/my/${id}/custom-items/${item.id}`, {
        method: 'DELETE', credentials: 'include'
      });
      setList(prev => ({
        ...prev,
        custom_items: prev.custom_items.filter(i => i.id !== item.id)
      }));
    } else if (isCreator) {
      await fetch(`/api/lists/my/${id}/master-items/${item.id}`, {
        method: 'DELETE', credentials: 'include'
      });
      setList(prev => ({
        ...prev,
        items: prev.items.filter(i => i.id !== item.id),
        item_count: Math.max(0, prev.item_count - 1)
      }));
    } else {
      // Non-creator: hide from personal view
      await fetch(`/api/lists/my/${id}/hide/${item.id}`, {
        method: 'POST', credentials: 'include'
      });
      setList(prev => ({
        ...prev,
        items: prev.items.map(i => i.id === item.id ? { ...i, is_hidden: true } : i)
      }));
    }
  };

  // Edit mode: unhide a master item (non-creator)
  const handleUnhideItem = async (item) => {
    await fetch(`/api/lists/my/${id}/hide/${item.id}`, {
      method: 'DELETE', credentials: 'include'
    });
    setList(prev => ({
      ...prev,
      items: prev.items.map(i => i.id === item.id ? { ...i, is_hidden: false } : i)
    }));
  };

  // Non-creator: publish customized version as new master list
  const handlePublish = async () => {
    if (!publishName.trim()) return;
    setPublishing(true);
    try {
      const res = await fetch(`/api/lists/my/${id}/publish`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: publishName.trim() })
      });
      if (!res.ok) throw new Error('Failed to publish');
      const data = await res.json();
      navigate(`/lists/${data.userListId}`);
    } catch (e) {
      console.error(e);
    } finally {
      setPublishing(false);
    }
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
              {isCreator && (
                <span className="text-xs text-green-400 border border-green-700/50 bg-green-900/20 px-2 py-0.5 rounded-full">
                  Your list
                </span>
              )}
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
        <div className="mt-4 flex items-center gap-3">
          <div className="flex-1">
            <ProgressBar visited={visitedCount} total={effectiveTotal} />
          </div>
          {/* Edit List button */}
          {!editMode && (
            <button
              onClick={() => setEditMode(true)}
              className="btn-secondary flex items-center gap-1.5 text-sm py-1.5 px-3 flex-shrink-0"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              Edit List
            </button>
          )}
          {editMode && (
            <button
              onClick={() => setEditMode(false)}
              className="btn-primary flex items-center gap-1.5 text-sm py-1.5 px-3 flex-shrink-0"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Done Editing
            </button>
          )}
        </div>
      </div>

      {/* Edit mode banner */}
      {editMode && (
        <div className="mb-4 rounded-lg border border-blue-700/50 bg-blue-900/20 px-4 py-3 text-sm">
          {isCreator ? (
            <p className="text-blue-300">
              <span className="font-semibold">Creator edit mode:</span> Adding or removing items updates the master list for all trackers.
            </p>
          ) : (
            <p className="text-blue-300">
              <span className="font-semibold">Personal edit mode:</span> Changes are stored only for your tracking. Use "Publish as New Master List" to share your customization with everyone.
            </p>
          )}
        </div>
      )}

      {/* View toggle */}
      {!editMode && (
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

          {/* Filters (list view only) */}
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
      )}

      {/* Edit mode: item list */}
      {editMode && (
        <div className="space-y-2">
          {allDisplayItems.map(item => (
            <EditItemRow
              key={`${item.isCustom ? 'c' : 'm'}-${item.id}`}
              item={item}
              isCreator={isCreator}
              onDelete={handleDeleteItem}
              onUnhide={handleUnhideItem}
            />
          ))}

          {/* Add new item form */}
          <div className="mt-4 rounded-lg border border-navy-600 bg-navy-900/50 p-4">
            <h3 className="text-sm font-medium text-white mb-3">
              {isCreator ? 'Add item to master list' : 'Add personal item'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
              <input
                type="text"
                className="input py-1.5 text-sm col-span-1 sm:col-span-2"
                placeholder="Item name *"
                value={newItem.name}
                onChange={e => setNewItem(f => ({ ...f, name: e.target.value }))}
                onKeyDown={e => e.key === 'Enter' && handleAddItem()}
              />
              <input
                type="text"
                className="input py-1.5 text-sm"
                placeholder="City (optional)"
                value={newItem.city}
                onChange={e => setNewItem(f => ({ ...f, city: e.target.value }))}
              />
              <input
                type="text"
                className="input py-1.5 text-sm"
                placeholder="Country (optional)"
                value={newItem.country}
                onChange={e => setNewItem(f => ({ ...f, country: e.target.value }))}
              />
              <input
                type="number"
                className="input py-1.5 text-sm"
                placeholder="Latitude (optional)"
                value={newItem.lat}
                onChange={e => setNewItem(f => ({ ...f, lat: e.target.value }))}
                step="any"
              />
              <input
                type="number"
                className="input py-1.5 text-sm"
                placeholder="Longitude (optional)"
                value={newItem.lng}
                onChange={e => setNewItem(f => ({ ...f, lng: e.target.value }))}
                step="any"
              />
            </div>
            <button
              onClick={handleAddItem}
              disabled={savingItem || !newItem.name.trim()}
              className="btn-primary text-sm py-1.5 px-4"
            >
              {savingItem ? 'Adding…' : '+ Add Item'}
            </button>
          </div>

          {/* Publish as new master list (non-creator only) */}
          {!isCreator && (
            <div className="mt-4 rounded-lg border border-purple-700/50 bg-purple-900/20 p-4">
              <h3 className="text-sm font-medium text-purple-300 mb-1">Publish as New Master List</h3>
              <p className="text-xs text-gray-400 mb-3">
                Save your customized version (visible items + personal additions) as a new master list available to all users.
              </p>
              <button
                onClick={() => { setPublishName(list.name + ' (Custom)'); setPublishModal(true); }}
                className="text-sm py-1.5 px-4 rounded-lg bg-purple-700 hover:bg-purple-600 text-white font-medium transition-colors"
              >
                Publish as New Master List
              </button>
            </div>
          )}
        </div>
      )}

      {/* Normal list view */}
      {!editMode && view === 'list' && (
        <div className="space-y-1">
          {filteredItems.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              {search || filter !== 'all' ? 'No items match your filters.' : 'No items in this list.'}
            </div>
          )}
          {filteredItems.map(item => (
            <ItemRow
              key={`${item.isCustom ? 'c' : 'm'}-${item.id}`}
              item={item}
              onClick={() => setSelectedItem(item)}
            />
          ))}
        </div>
      )}

      {/* Map view */}
      {!editMode && view === 'map' && hasMapData && (
        <MapView items={filteredItems} onItemClick={setSelectedItem} />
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

      {/* Publish modal */}
      {publishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setPublishModal(false)}>
          <div className="bg-navy-900 border border-navy-700 rounded-xl p-6 w-full max-w-md mx-4" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold text-white mb-2">Publish as New Master List</h2>
            <p className="text-sm text-gray-400 mb-4">
              This will create a new master list combining the visible items from "{list.name}" plus any personal items you added.
            </p>
            <label className="text-sm text-gray-400 block mb-1.5">New list name</label>
            <input
              type="text"
              className="input mb-4"
              value={publishName}
              onChange={e => setPublishName(e.target.value)}
              autoFocus
            />
            <div className="flex gap-2">
              <button
                onClick={handlePublish}
                disabled={publishing || !publishName.trim()}
                className="btn-primary flex-1"
              >
                {publishing ? 'Publishing…' : 'Publish'}
              </button>
              <button onClick={() => setPublishModal(false)} className="btn-secondary flex-1">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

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
          {item.isCustom && (
            <span className="text-xs text-blue-400 border border-blue-700/50 px-1.5 py-0 rounded-full">Personal</span>
          )}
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

function EditItemRow({ item, isCreator, onDelete, onUnhide }) {
  const isHidden = item.is_hidden;

  return (
    <div className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${
      isHidden
        ? 'bg-navy-950/50 border-navy-800 opacity-50'
        : item.isCustom
          ? 'bg-blue-900/10 border-blue-800/40'
          : 'bg-navy-900/50 border-navy-700'
    }`}>
      {/* Item info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className={`text-sm font-medium ${isHidden ? 'text-gray-500 line-through' : 'text-gray-200'}`}>
            {item.name}
          </span>
          {item.isCustom && (
            <span className="text-xs text-blue-400 border border-blue-700/50 px-1.5 py-0 rounded-full">Personal</span>
          )}
          {isHidden && (
            <span className="text-xs text-gray-600">Hidden</span>
          )}
          {(item.city || item.country) && !isHidden && (
            <span className="text-xs text-gray-500">
              {[item.city, item.country].filter(Boolean).join(', ')}
            </span>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1 flex-shrink-0">
        {isHidden && !isCreator ? (
          // Non-creator: restore hidden item
          <button
            onClick={() => onUnhide(item)}
            className="text-xs text-blue-400 hover:text-blue-300 border border-blue-700/50 px-2 py-1 rounded transition-colors"
            title="Restore item"
          >
            Restore
          </button>
        ) : (
          // Delete / hide button
          <button
            onClick={() => onDelete(item)}
            className="text-gray-500 hover:text-red-400 transition-colors p-1.5 rounded hover:bg-red-900/20"
            title={isCreator ? 'Remove from master list' : item.isCustom ? 'Delete personal item' : 'Hide from my list'}
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
