import React, { useEffect, useRef } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';

export default function MapView({ items, onItemClick }) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    const token = import.meta.env.VITE_MAPBOX_TOKEN;
    console.log('[MapView] Mapbox token:', token ? `${token.slice(0, 10)}...` : 'NOT SET');

    if (!token) {
      console.error('[MapView] VITE_MAPBOX_TOKEN is not set — map will not render');
      return;
    }

    mapboxgl.accessToken = token;
    console.log('[MapView] Initializing Mapbox GL map...');

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      zoom: 1.5,
      center: [0, 20],
    });

    mapRef.current = map;
    map.addControl(new mapboxgl.NavigationControl(), 'top-right');

    // Resize whenever the container changes size (handles tab switching)
    const resizeObserver = new ResizeObserver(() => {
      if (mapRef.current) mapRef.current.resize();
    });
    resizeObserver.observe(mapContainerRef.current);

    map.on('load', () => {
      console.log('[MapView] Map loaded, rendering', items.length, 'items...');

      const geoItems = items.filter(i => i.geo_type === 'country' || i.geo_type === 'state');
      const pinItems = items.filter(i => !i.geo_type && i.lat != null && i.lng != null);

      // ── Geographic items: fill polygons ──────────────────────────────────────
      if (geoItems.length > 0) {
        geoItems.forEach(async (item) => {
          if (!item.geo_id) return;
          try {
            const res = await fetch(`/api/geo/${encodeURIComponent(item.geo_id)}/polygon`);
            if (!res.ok) return;
            const geojson = await res.json();

            const sourceId = `geo-src-${item.id}`;
            const fillId = `geo-fill-${item.id}`;
            const lineId = `geo-line-${item.id}`;

            if (map.getSource(sourceId)) return;

            map.addSource(sourceId, { type: 'geojson', data: geojson });

            map.addLayer({
              id: fillId,
              type: 'fill',
              source: sourceId,
              paint: {
                'fill-color': item.visited ? '#22c55e' : '#374151',
                'fill-opacity': item.visited ? 0.45 : 0.2,
              },
            });

            map.addLayer({
              id: lineId,
              type: 'line',
              source: sourceId,
              paint: {
                'line-color': item.visited ? '#16a34a' : '#4b5563',
                'line-width': 1,
              },
            });

            map.on('click', fillId, () => onItemClick && onItemClick(item));
            map.on('mouseenter', fillId, () => { map.getCanvas().style.cursor = 'pointer'; });
            map.on('mouseleave', fillId, () => { map.getCanvas().style.cursor = ''; });
          } catch (err) {
            console.warn('[MapView] Failed to load polygon for', item.geo_id, err);
          }
        });
      }

      // ── Non-geographic items: pin markers ────────────────────────────────────
      pinItems.forEach(item => {
        const el = document.createElement('div');
        if (item.visited) {
          el.style.cssText =
            'width:12px;height:12px;background:#22c55e;border-radius:50%;' +
            'border:2px solid #16a34a;box-shadow:0 0 6px rgba(34,197,94,0.6);cursor:pointer';
        } else {
          el.style.cssText =
            'width:10px;height:10px;background:#374151;border-radius:50%;' +
            'border:2px solid #4b5563;cursor:pointer';
        }

        new mapboxgl.Marker({ element: el })
          .setLngLat([item.lng, item.lat])
          .addTo(map);

        el.addEventListener('click', () => onItemClick && onItemClick(item));
      });

      // Fit map to pin items when there are no geo polygons
      if (pinItems.length > 0 && geoItems.length === 0) {
        const bounds = new mapboxgl.LngLatBounds();
        pinItems.forEach(item => bounds.extend([item.lng, item.lat]));
        map.fitBounds(bounds, { padding: 60, maxZoom: 10, duration: 800 });
      }
    });

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  return (
    <div>
      <div
        ref={mapContainerRef}
        className="w-full rounded-xl overflow-hidden"
        style={{ height: '500px' }}
      />
      <p className="text-xs text-gray-500 mt-2 text-center">
        Green = visited &bull; Grey = not visited &bull; Click to log a visit
      </p>
    </div>
  );
}
