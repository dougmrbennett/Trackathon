import React, { useEffect, useRef, useState } from 'react';

const GEO_BORDER_TYPES = new Set(['country', 'state', 'province', 'region']);

// Determine whether this list should render as shaded borders or pins.
// Returns 'country' | 'region' | 'pins'
function detectListType(items) {
  if (!items.length) return 'pins';

  const typeCounts = {};
  for (const item of items) {
    if (item.geo_type) typeCounts[item.geo_type] = (typeCounts[item.geo_type] || 0) + 1;
  }

  const borderItems = Object.entries(typeCounts)
    .filter(([t]) => GEO_BORDER_TYPES.has(t))
    .reduce((sum, [, c]) => sum + c, 0);

  if (borderItems / items.length <= 0.5) return 'pins';

  // Find the dominant geo type
  const dominant = Object.entries(typeCounts)
    .filter(([t]) => GEO_BORDER_TYPES.has(t))
    .sort((a, b) => b[1] - a[1])[0]?.[0];

  return dominant === 'country' ? 'country' : 'region';
}

// Fetch ISO alpha-3 code for a country name via the geo search API
async function fetchIso3(name) {
  try {
    const res = await fetch(`/api/geo/search?q=${encodeURIComponent(name)}&levels=country&limit=1`);
    if (!res.ok) return null;
    const data = await res.json();
    return data[0]?.iso3 || null;
  } catch {
    return null;
  }
}

// Fetch GeoJSON polygon for a state/region by name
async function fetchPolygon(name) {
  try {
    // First search for the geo_id
    const searchRes = await fetch(`/api/geo/search?q=${encodeURIComponent(name)}&levels=state&limit=1`);
    if (!searchRes.ok) return null;
    const searchData = await searchRes.json();
    if (!searchData[0]?.id) return null;

    const polyRes = await fetch(`/api/geo/${searchData[0].id}/polygon`);
    if (!polyRes.ok) return null;
    return await polyRes.json();
  } catch {
    return null;
  }
}

// ─── Country border shading ───────────────────────────────────────────────────
async function setupCountryMap(map, items, onItemClick) {
  // Resolve iso3 codes for all items in parallel
  const isoResults = await Promise.all(
    items.map(item => fetchIso3(item.name))
  );

  const visitedIso = [];
  const isoToItem = {};
  items.forEach((item, i) => {
    const iso3 = isoResults[i];
    if (iso3) {
      isoToItem[iso3] = item;
      if (item.visited) visitedIso.push(iso3);
    }
  });

  map.addSource('country-boundaries', {
    type: 'vector',
    url: 'mapbox://mapbox.country-boundaries-v1'
  });

  // Visited countries — green
  map.addLayer({
    id: 'visited-countries',
    type: 'fill',
    source: 'country-boundaries',
    'source-layer': 'country_boundaries',
    paint: { 'fill-color': '#22C55E', 'fill-opacity': 0.5 },
    filter: visitedIso.length
      ? ['in', 'iso_3166_1_alpha_3', ...visitedIso]
      : ['==', 'iso_3166_1_alpha_3', '__none__']
  });

  // Unvisited countries — grey (only those in the list)
  const allListIso = Object.keys(isoToItem);
  const unvisitedIso = allListIso.filter(c => !visitedIso.includes(c));
  map.addLayer({
    id: 'unvisited-countries',
    type: 'fill',
    source: 'country-boundaries',
    'source-layer': 'country_boundaries',
    paint: { 'fill-color': '#D1D5DB', 'fill-opacity': 0.3 },
    filter: unvisitedIso.length
      ? ['in', 'iso_3166_1_alpha_3', ...unvisitedIso]
      : ['==', 'iso_3166_1_alpha_3', '__none__']
  });

  // Country borders
  map.addLayer({
    id: 'country-borders',
    type: 'line',
    source: 'country-boundaries',
    'source-layer': 'country_boundaries',
    paint: { 'line-color': '#555555', 'line-width': 0.5 }
  });

  // Click handler
  map.on('click', 'visited-countries', e => {
    const iso = e.features[0]?.properties?.iso_3166_1_alpha_3;
    const item = iso && isoToItem[iso];
    if (item && onItemClick) onItemClick(item);
  });
  map.on('click', 'unvisited-countries', e => {
    const iso = e.features[0]?.properties?.iso_3166_1_alpha_3;
    const item = iso && isoToItem[iso];
    if (item && onItemClick) onItemClick(item);
  });

  map.on('mouseenter', 'visited-countries', () => { map.getCanvas().style.cursor = 'pointer'; });
  map.on('mouseleave', 'visited-countries', () => { map.getCanvas().style.cursor = ''; });
  map.on('mouseenter', 'unvisited-countries', () => { map.getCanvas().style.cursor = 'pointer'; });
  map.on('mouseleave', 'unvisited-countries', () => { map.getCanvas().style.cursor = ''; });

  // Fit to visited countries if any, else to all list countries
  if (visitedIso.length > 0) {
    map.setFilter('visited-countries', ['in', 'iso_3166_1_alpha_3', ...visitedIso]);
  }
}

// ─── State / province / region border shading ─────────────────────────────────
async function setupRegionMap(map, items, onItemClick) {
  // Check if all items are US states — if so, use the Mapbox ADM1 tileset
  const isUSStates = items.every(item =>
    item.country === 'United States' || item.country === 'US' || item.country === 'USA'
  );

  if (isUSStates) {
    await setupUSStateMap(map, items, onItemClick);
  } else {
    await setupGeoJSONRegionMap(map, items, onItemClick);
  }
}

async function setupUSStateMap(map, items, onItemClick) {
  // Build iso_3166_2 codes (e.g. "US-CA") from state names
  const stateAbbr = {
    'Alabama': 'AL', 'Alaska': 'AK', 'Arizona': 'AZ', 'Arkansas': 'AR',
    'California': 'CA', 'Colorado': 'CO', 'Connecticut': 'CT', 'Delaware': 'DE',
    'Florida': 'FL', 'Georgia': 'GA', 'Hawaii': 'HI', 'Idaho': 'ID',
    'Illinois': 'IL', 'Indiana': 'IN', 'Iowa': 'IA', 'Kansas': 'KS',
    'Kentucky': 'KY', 'Louisiana': 'LA', 'Maine': 'ME', 'Maryland': 'MD',
    'Massachusetts': 'MA', 'Michigan': 'MI', 'Minnesota': 'MN', 'Mississippi': 'MS',
    'Missouri': 'MO', 'Montana': 'MT', 'Nebraska': 'NE', 'Nevada': 'NV',
    'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM', 'New York': 'NY',
    'North Carolina': 'NC', 'North Dakota': 'ND', 'Ohio': 'OH', 'Oklahoma': 'OK',
    'Oregon': 'OR', 'Pennsylvania': 'PA', 'Rhode Island': 'RI', 'South Carolina': 'SC',
    'South Dakota': 'SD', 'Tennessee': 'TN', 'Texas': 'TX', 'Utah': 'UT',
    'Vermont': 'VT', 'Virginia': 'VA', 'Washington': 'WA', 'West Virginia': 'WV',
    'Wisconsin': 'WI', 'Wyoming': 'WY', 'District of Columbia': 'DC'
  };

  const visitedCodes = [];
  const unvisitedCodes = [];
  const codeToItem = {};

  items.forEach(item => {
    const abbr = stateAbbr[item.name];
    if (!abbr) return;
    const code = `US-${abbr}`;
    codeToItem[code] = item;
    if (item.visited) visitedCodes.push(code);
    else unvisitedCodes.push(code);
  });

  map.addSource('state-boundaries', {
    type: 'vector',
    url: 'mapbox://mapbox.boundaries-adm1-v4'
  });

  map.addLayer({
    id: 'visited-states',
    type: 'fill',
    source: 'state-boundaries',
    'source-layer': 'boundaries_adm1_v4',
    paint: { 'fill-color': '#22C55E', 'fill-opacity': 0.5 },
    filter: visitedCodes.length
      ? ['in', 'iso_3166_2', ...visitedCodes]
      : ['==', 'iso_3166_2', '__none__']
  });

  map.addLayer({
    id: 'unvisited-states',
    type: 'fill',
    source: 'state-boundaries',
    'source-layer': 'boundaries_adm1_v4',
    paint: { 'fill-color': '#D1D5DB', 'fill-opacity': 0.3 },
    filter: unvisitedCodes.length
      ? ['in', 'iso_3166_2', ...unvisitedCodes]
      : ['==', 'iso_3166_2', '__none__']
  });

  map.addLayer({
    id: 'state-borders',
    type: 'line',
    source: 'state-boundaries',
    'source-layer': 'boundaries_adm1_v4',
    paint: { 'line-color': '#555555', 'line-width': 0.5 },
    filter: ['in', 'iso_3166_2', ...[...visitedCodes, ...unvisitedCodes]]
  });

  ['visited-states', 'unvisited-states'].forEach(layerId => {
    map.on('click', layerId, e => {
      const code = e.features[0]?.properties?.iso_3166_2;
      const item = code && codeToItem[code];
      if (item && onItemClick) onItemClick(item);
    });
    map.on('mouseenter', layerId, () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', layerId, () => { map.getCanvas().style.cursor = ''; });
  });

  // Fit to continental US
  map.fitBounds([[-125, 24], [-66, 49]], { padding: 20 });
}

async function setupGeoJSONRegionMap(map, items, onItemClick) {
  // Fetch polygons in parallel — skip if fetch fails
  const polygons = await Promise.all(
    items.map(item => fetchPolygon(item.name).catch(() => null))
  );

  const features = [];
  items.forEach((item, i) => {
    const geom = polygons[i];
    if (!geom) return;
    features.push({
      type: 'Feature',
      geometry: geom,
      properties: { itemId: item.id, name: item.name, visited: item.visited }
    });
  });

  if (!features.length) return;

  map.addSource('regions', {
    type: 'geojson',
    data: { type: 'FeatureCollection', features }
  });

  map.addLayer({
    id: 'visited-regions',
    type: 'fill',
    source: 'regions',
    paint: { 'fill-color': '#22C55E', 'fill-opacity': 0.5 },
    filter: ['==', 'visited', true]
  });

  map.addLayer({
    id: 'unvisited-regions',
    type: 'fill',
    source: 'regions',
    paint: { 'fill-color': '#D1D5DB', 'fill-opacity': 0.3 },
    filter: ['==', 'visited', false]
  });

  map.addLayer({
    id: 'region-borders',
    type: 'line',
    source: 'regions',
    paint: { 'line-color': '#555555', 'line-width': 0.75 }
  });

  const itemById = Object.fromEntries(items.map(i => [i.id, i]));
  ['visited-regions', 'unvisited-regions'].forEach(layerId => {
    map.on('click', layerId, e => {
      const itemId = e.features[0]?.properties?.itemId;
      const item = itemId && itemById[itemId];
      if (item && onItemClick) onItemClick(item);
    });
    map.on('mouseenter', layerId, () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', layerId, () => { map.getCanvas().style.cursor = ''; });
  });

  // Fit bounds to all region polygons
  const mapboxgl = window.mapboxgl;
  const bounds = new mapboxgl.LngLatBounds();
  features.forEach(f => {
    const coords = f.geometry.type === 'Polygon'
      ? f.geometry.coordinates[0]
      : f.geometry.coordinates.flat(2);
    coords.forEach(([lng, lat]) => bounds.extend([lng, lat]));
  });
  if (!bounds.isEmpty()) map.fitBounds(bounds, { padding: 40 });
}

// ─── Pin map for non-geographic lists ────────────────────────────────────────
function setupPinMap(map, items, onItemClick) {
  const mapboxgl = window.mapboxgl;
  const mappable = items.filter(i => i.lat != null && i.lng != null);
  if (!mappable.length) return;

  mappable.forEach(item => {
    const el = document.createElement('div');
    el.style.cssText = [
      'width:12px', 'height:12px', 'border-radius:50%',
      `background:${item.visited ? '#22C55E' : '#D1D5DB'}`,
      'border:2px solid ' + (item.visited ? '#16A34A' : '#9CA3AF'),
      'cursor:pointer', 'box-sizing:border-box'
    ].join(';');

    const marker = new mapboxgl.Marker({ element: el })
      .setLngLat([item.lng, item.lat])
      .addTo(map);

    const popup = new mapboxgl.Popup({ offset: 12, closeButton: false })
      .setHTML(`
        <div style="font-family:system-ui,sans-serif;padding:4px 2px;min-width:130px">
          <div style="font-weight:600;font-size:13px;margin-bottom:2px">${item.name}</div>
          ${(item.city || item.country) ? `<div style="font-size:11px;color:#6b7280">${[item.city, item.country].filter(Boolean).join(', ')}</div>` : ''}
          <div style="margin-top:4px;font-size:11px;color:${item.visited ? '#16a34a' : '#9ca3af'}">${item.visited ? '✓ Visited' : 'Not visited'}</div>
        </div>
      `);

    el.addEventListener('mouseenter', () => popup.addTo(map).setLngLat([item.lng, item.lat]));
    el.addEventListener('mouseleave', () => popup.remove());
    el.addEventListener('click', () => onItemClick && onItemClick(item));
  });

  // Fit bounds to all pins
  if (mappable.length === 1) {
    map.setCenter([mappable[0].lng, mappable[0].lat]);
    map.setZoom(10);
  } else {
    const bounds = new mapboxgl.LngLatBounds();
    mappable.forEach(i => bounds.extend([i.lng, i.lat]));
    map.fitBounds(bounds, { padding: 60 });
  }
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function MapView({ items = [], onItemClick }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'error' | 'no-token'

  useEffect(() => {
    if (mapInstanceRef.current) return;

    const mapboxgl = window.mapboxgl;
    if (!mapboxgl) {
      setStatus('error');
      return;
    }

    const token = import.meta.env.VITE_MAPBOX_TOKEN;
    if (!token) {
      setStatus('no-token');
      return;
    }

    mapboxgl.accessToken = token;

    const listType = detectListType(items);

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: 'mapbox://styles/mapbox/light-v11',
      center: [10, 20],
      zoom: 1.5,
      attributionControl: true
    });

    map.addControl(new mapboxgl.NavigationControl(), 'top-right');
    mapInstanceRef.current = map;

    map.on('load', async () => {
      try {
        if (listType === 'country') {
          await setupCountryMap(map, items, onItemClick);
        } else if (listType === 'region') {
          await setupRegionMap(map, items, onItemClick);
        } else {
          setupPinMap(map, items, onItemClick);
        }
        setStatus('ready');
      } catch (err) {
        console.error('MapView setup error:', err);
        setStatus('error');
      }
    });

    map.on('error', e => {
      console.error('Mapbox error:', e.error?.message || e);
    });

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  const listType = detectListType(items);
  const visitedCount = items.filter(i => i.visited).length;

  return (
    <div className="relative">
      {/* Map container */}
      <div
        ref={mapContainerRef}
        className="w-full rounded-xl overflow-hidden"
        style={{ height: '500px' }}
      />

      {/* Loading overlay */}
      {status === 'loading' && (
        <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-gray-100">
          <div className="text-center">
            <div className="w-8 h-8 border-4 border-gray-300 border-t-green-500 rounded-full animate-spin mx-auto mb-2" />
            <p className="text-sm text-gray-500">Loading map…</p>
          </div>
        </div>
      )}

      {/* No token notice */}
      {status === 'no-token' && (
        <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-gray-100">
          <div className="text-center px-6">
            <p className="text-gray-600 font-medium mb-1">Mapbox token not configured</p>
            <p className="text-sm text-gray-400">Set <code className="bg-gray-200 px-1 rounded">VITE_MAPBOX_TOKEN</code> in your client <code>.env</code> file.</p>
          </div>
        </div>
      )}

      {/* Error notice */}
      {status === 'error' && (
        <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-gray-100">
          <p className="text-gray-500 text-sm">Failed to load map.</p>
        </div>
      )}

      {/* Legend */}
      {status === 'ready' && (
        <p className="text-xs text-gray-500 mt-2 text-center">
          {listType === 'pins'
            ? 'Green pins = visited • Grey pins = not visited • Click a pin to log a visit'
            : `Green = visited (${visitedCount}) • Grey = not visited • Click a region to log a visit`}
        </p>
      )}
    </div>
  );
}
