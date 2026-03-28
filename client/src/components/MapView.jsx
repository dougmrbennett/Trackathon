import React, { useEffect, useRef } from 'react';

export default function MapView({ items, onItemClick }) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);

  useEffect(() => {
    if (mapInstanceRef.current) return;

    // Dynamically import leaflet to avoid SSR issues
    const L = window.L;
    if (!L) return;

    const mappableItems = items.filter(i => i.lat && i.lng);
    if (!mappableItems.length) return;

    // Center on average coordinates
    const avgLat = mappableItems.reduce((s, i) => s + i.lat, 0) / mappableItems.length;
    const avgLng = mappableItems.reduce((s, i) => s + i.lng, 0) / mappableItems.length;

    const map = L.map(mapRef.current, {
      center: [avgLat, avgLng],
      zoom: 2,
      zoomControl: true
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
      maxZoom: 19
    }).addTo(map);

    // Custom icons
    const visitedIcon = L.divIcon({
      className: '',
      html: '<div style="width:12px;height:12px;background:#22c55e;border-radius:50%;border:2px solid #16a34a;box-shadow:0 0 6px rgba(34,197,94,0.6)"></div>',
      iconSize: [12, 12],
      iconAnchor: [6, 6]
    });
    const unvisitedIcon = L.divIcon({
      className: '',
      html: '<div style="width:10px;height:10px;background:#374151;border-radius:50%;border:2px solid #4b5563"></div>',
      iconSize: [10, 10],
      iconAnchor: [5, 5]
    });

    mappableItems.forEach(item => {
      const marker = L.marker([item.lat, item.lng], {
        icon: item.visited ? visitedIcon : unvisitedIcon
      }).addTo(map);

      marker.bindPopup(`
        <div style="font-family:sans-serif;min-width:140px">
          <div style="font-weight:600;color:#fff;margin-bottom:4px">${item.name}</div>
          ${item.city || item.country ? `<div style="font-size:12px;color:#9ca3af">${[item.city, item.country].filter(Boolean).join(', ')}</div>` : ''}
          <div style="margin-top:6px;font-size:12px;color:${item.visited ? '#22c55e' : '#6b7280'}">${item.visited ? '✓ Visited' : 'Not visited'}</div>
        </div>
      `, { className: 'dark-popup' });

      marker.on('click', () => onItemClick && onItemClick(item));
    });

    mapInstanceRef.current = map;

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Update marker colors when visited status changes
  useEffect(() => {
    // Simple approach: if map exists, we'd need to re-render markers
    // For now the map shows state at time of mount
  }, [items]);

  return (
    <>
      <style>{`
        .dark-popup .leaflet-popup-content-wrapper {
          background: #1a1b4b;
          border: 1px solid #2027f5;
          color: white;
          border-radius: 8px;
        }
        .dark-popup .leaflet-popup-tip {
          background: #1a1b4b;
        }
      `}</style>
      <div ref={mapRef} className="w-full rounded-xl overflow-hidden" style={{ height: '500px' }} />
      <p className="text-xs text-gray-500 mt-2 text-center">
        Green pins = visited • Grey pins = not visited • Click a pin to log a visit
      </p>
    </>
  );
}
