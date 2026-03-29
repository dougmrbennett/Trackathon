import React, { useEffect, useRef, useMemo } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';

// FIPS code → ISO 3166-2 state geo_id (used when loading us-atlas TopoJSON)
const FIPS_TO_STATE_GEO_ID = {
  '01':'US-AL','02':'US-AK','04':'US-AZ','05':'US-AR','06':'US-CA',
  '08':'US-CO','09':'US-CT','10':'US-DE','11':'US-DC','12':'US-FL',
  '13':'US-GA','15':'US-HI','16':'US-ID','17':'US-IL','18':'US-IN',
  '19':'US-IA','20':'US-KS','21':'US-KY','22':'US-LA','23':'US-ME',
  '24':'US-MD','25':'US-MA','26':'US-MI','27':'US-MN','28':'US-MS',
  '29':'US-MO','30':'US-MT','31':'US-NE','32':'US-NV','33':'US-NH',
  '34':'US-NJ','35':'US-NM','36':'US-NY','37':'US-NC','38':'US-ND',
  '39':'US-OH','40':'US-OK','41':'US-OR','42':'US-PA','44':'US-RI',
  '45':'US-SC','46':'US-SD','47':'US-TN','48':'US-TX','49':'US-UT',
  '50':'US-VT','51':'US-VA','53':'US-WA','54':'US-WV','55':'US-WI',
  '56':'US-WY'
};

export default function MapView({ items, onItemClick }) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef([]);
  const styleLoadedRef = useRef(false);

  const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;

  // Detect the geo mode from items
  const geoType = useMemo(() => {
    const item = items.find(i => i.geo_type && i.geo_id);
    return item?.geo_type ?? null;
  }, [items]);

  const isCountryMode = geoType === 'country';
  const isStateMode = geoType === 'state';
  const isGeoMode = isCountryMode || isStateMode;

  // ── Derived visit sets ────────────────────────────────────────────────────
  const visitedGeoIds = useMemo(
    () => items.filter(i => i.visited && i.geo_id).map(i => i.geo_id),
    [items]
  );
  const allGeoIds = useMemo(
    () => items.filter(i => i.geo_id).map(i => i.geo_id),
    [items]
  );
  const unvisitedGeoIds = useMemo(
    () => allGeoIds.filter(id => !visitedGeoIds.includes(id)),
    [allGeoIds, visitedGeoIds]
  );

  // ── Initialize map ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!MAPBOX_TOKEN || mapInstanceRef.current) return;

    mapboxgl.accessToken = MAPBOX_TOKEN;

    const mappableItems = items.filter(i => i.lat && i.lng);
    let center = [0, 20];
    let zoom = 1.5;

    if (!isGeoMode && mappableItems.length) {
      const avgLng = mappableItems.reduce((s, i) => s + i.lng, 0) / mappableItems.length;
      const avgLat = mappableItems.reduce((s, i) => s + i.lat, 0) / mappableItems.length;
      center = [avgLng, avgLat];
      zoom = mappableItems.length === 1 ? 10 : 3;
    }

    const map = new mapboxgl.Map({
      container: mapRef.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center,
      zoom,
      attributionControl: false
    });

    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-right');

    map.on('load', () => {
      styleLoadedRef.current = true;

      if (isCountryMode) {
        setupCountryLayers(map, visitedGeoIds, unvisitedGeoIds);
      } else if (isStateMode) {
        setupStateLayers(map, visitedGeoIds, unvisitedGeoIds);
      } else {
        setupPinMarkers(map, items, onItemClick, markersRef);
      }
    });

    mapInstanceRef.current = map;

    return () => {
      styleLoadedRef.current = false;
      markersRef.current.forEach(m => m.remove());
      markersRef.current = [];
      map.remove();
      mapInstanceRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Update layers / markers when visited status changes ───────────────────
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !styleLoadedRef.current) return;

    if (isCountryMode) {
      updateCountryFilters(map, visitedGeoIds, unvisitedGeoIds);
    } else if (isStateMode) {
      updateStateFilters(map, visitedGeoIds, unvisitedGeoIds);
    } else {
      // Rebuild pin markers
      markersRef.current.forEach(m => m.remove());
      markersRef.current = [];
      setupPinMarkers(map, items, onItemClick, markersRef);
    }
  }, [items, visitedGeoIds, unvisitedGeoIds, isCountryMode, isStateMode, onItemClick]);

  if (!MAPBOX_TOKEN) {
    return (
      <div className="w-full rounded-xl bg-navy-900 border border-navy-700 flex items-center justify-center" style={{ height: '500px' }}>
        <p className="text-gray-400 text-sm">Mapbox token not configured. Set VITE_MAPBOX_TOKEN in client/.env</p>
      </div>
    );
  }

  return (
    <>
      <div ref={mapRef} className="w-full rounded-xl overflow-hidden" style={{ height: '500px' }} />
      <p className="text-xs text-gray-500 mt-2 text-center">
        {isGeoMode
          ? 'Green = visited · Grey = not visited'
          : 'Green pins = visited · Grey pins = not visited · Click a pin to log a visit'}
      </p>
    </>
  );
}

// ── Country choropleth ────────────────────────────────────────────────────────

function setupCountryLayers(map, visitedIds, unvisitedIds) {
  map.addSource('country-boundaries', {
    type: 'vector',
    url: 'mapbox://mapbox.country-boundaries-v1'
  });

  // Unvisited fill (grey, 20%)
  map.addLayer({
    id: 'countries-unvisited',
    type: 'fill',
    source: 'country-boundaries',
    'source-layer': 'country_boundaries',
    filter: buildIsoFilter('iso_3166_1', unvisitedIds),
    paint: { 'fill-color': '#6b7280', 'fill-opacity': 0.2 }
  });

  // Visited fill (green, 40%)
  map.addLayer({
    id: 'countries-visited',
    type: 'fill',
    source: 'country-boundaries',
    'source-layer': 'country_boundaries',
    filter: buildIsoFilter('iso_3166_1', visitedIds),
    paint: { 'fill-color': '#22c55e', 'fill-opacity': 0.4 }
  });

  // Border for listed countries
  map.addLayer({
    id: 'countries-border',
    type: 'line',
    source: 'country-boundaries',
    'source-layer': 'country_boundaries',
    filter: buildIsoFilter('iso_3166_1', [...visitedIds, ...unvisitedIds]),
    paint: { 'line-color': '#4b5563', 'line-width': 0.5 }
  });
}

function updateCountryFilters(map, visitedIds, unvisitedIds) {
  if (!map.getLayer('countries-visited')) return;
  map.setFilter('countries-visited', buildIsoFilter('iso_3166_1', visitedIds));
  map.setFilter('countries-unvisited', buildIsoFilter('iso_3166_1', unvisitedIds));
  map.setFilter('countries-border', buildIsoFilter('iso_3166_1', [...visitedIds, ...unvisitedIds]));
}

// ── US State choropleth ───────────────────────────────────────────────────────

function setupStateLayers(map, visitedIds, unvisitedIds) {
  // Load us-atlas TopoJSON from CDN and convert to GeoJSON inline
  fetch('https://cdn.jsdelivr.net/npm/us-atlas@3/states-10m.json')
    .then(r => r.json())
    .then(topology => {
      // Convert TopoJSON → GeoJSON without a library by using the arc/transform
      const geojson = topoToGeo(topology, 'states');

      // Annotate each feature with our geo_id (US-XX format)
      geojson.features.forEach(f => {
        const fips = String(f.id).padStart(2, '0');
        f.properties.geo_id = FIPS_TO_STATE_GEO_ID[fips] || null;
      });

      map.addSource('us-states', { type: 'geojson', data: geojson });

      map.addLayer({
        id: 'states-unvisited',
        type: 'fill',
        source: 'us-states',
        filter: buildGeoJsonFilter(unvisitedIds),
        paint: { 'fill-color': '#6b7280', 'fill-opacity': 0.2 }
      });

      map.addLayer({
        id: 'states-visited',
        type: 'fill',
        source: 'us-states',
        filter: buildGeoJsonFilter(visitedIds),
        paint: { 'fill-color': '#22c55e', 'fill-opacity': 0.4 }
      });

      map.addLayer({
        id: 'states-border',
        type: 'line',
        source: 'us-states',
        filter: buildGeoJsonFilter([...visitedIds, ...unvisitedIds]),
        paint: { 'line-color': '#4b5563', 'line-width': 0.5 }
      });

      // Fit map to continental US
      map.fitBounds([[-125, 24], [-66, 50]], { padding: 20 });
    })
    .catch(err => console.error('Failed to load US states GeoJSON:', err));
}

function updateStateFilters(map, visitedIds, unvisitedIds) {
  if (!map.getLayer('states-visited')) return;
  map.setFilter('states-visited', buildGeoJsonFilter(visitedIds));
  map.setFilter('states-unvisited', buildGeoJsonFilter(unvisitedIds));
  map.setFilter('states-border', buildGeoJsonFilter([...visitedIds, ...unvisitedIds]));
}

// ── Pin markers ───────────────────────────────────────────────────────────────

function setupPinMarkers(map, items, onItemClick, markersRef) {
  const mappableItems = items.filter(i => i.lat && i.lng);

  mappableItems.forEach(item => {
    const el = document.createElement('div');
    el.style.cssText = item.visited
      ? 'width:14px;height:14px;background:#22c55e;border-radius:50%;border:2px solid #16a34a;box-shadow:0 0 8px rgba(34,197,94,0.6);cursor:pointer;transition:transform .15s'
      : 'width:12px;height:12px;background:#374151;border-radius:50%;border:2px solid #4b5563;cursor:pointer;transition:transform .15s';

    el.addEventListener('mouseenter', () => { el.style.transform = 'scale(1.4)'; });
    el.addEventListener('mouseleave', () => { el.style.transform = 'scale(1)'; });
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      onItemClick && onItemClick(item);
    });

    const popup = new mapboxgl.Popup({ offset: 12, closeButton: false, className: 'trackathon-popup' })
      .setHTML(`
        <div style="font-family:sans-serif;min-width:130px;padding:2px 0">
          <div style="font-weight:600;color:#fff;margin-bottom:3px;font-size:13px">${escapeHtml(item.name)}</div>
          ${item.city || item.country
            ? `<div style="font-size:11px;color:#9ca3af">${[item.city, item.country].filter(Boolean).map(escapeHtml).join(', ')}</div>`
            : ''}
          <div style="margin-top:5px;font-size:11px;color:${item.visited ? '#22c55e' : '#6b7280'}">${item.visited ? '✓ Visited' : 'Not visited'}</div>
        </div>
      `);

    const marker = new mapboxgl.Marker({ element: el })
      .setLngLat([item.lng, item.lat])
      .setPopup(popup)
      .addTo(map);

    markersRef.current.push(marker);
  });
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function buildIsoFilter(property, ids) {
  if (!ids.length) return ['==', ['get', property], '__none__'];
  return ['in', ['get', property], ['literal', ids]];
}

function buildGeoJsonFilter(geoIds) {
  if (!geoIds.length) return ['==', ['get', 'geo_id'], '__none__'];
  return ['in', ['get', 'geo_id'], ['literal', geoIds]];
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Minimal TopoJSON → GeoJSON converter (no external library needed).
 * Handles the standard us-atlas format.
 */
function topoToGeo(topology, objectName) {
  const obj = topology.objects[objectName];
  const transform = topology.transform;
  const scale = transform.scale;
  const translate = transform.translate;

  function decodeArc(arc) {
    let x = 0, y = 0;
    return arc.map(([dx, dy]) => {
      x += dx;
      y += dy;
      return [x * scale[0] + translate[0], y * scale[1] + translate[1]];
    });
  }

  function getArc(i) {
    return i < 0 ? decodeArc(topology.arcs[~i]).reverse() : decodeArc(topology.arcs[i]);
  }

  function ringToCoords(ring) {
    const coords = [];
    for (const i of ring) {
      const arc = getArc(i);
      // Avoid duplicating the junction point between arcs
      coords.push(...(coords.length ? arc.slice(1) : arc));
    }
    return coords;
  }

  function toGeometry(geom) {
    if (geom.type === 'Polygon') {
      return { type: 'Polygon', coordinates: geom.arcs.map(ringToCoords) };
    }
    if (geom.type === 'MultiPolygon') {
      return { type: 'MultiPolygon', coordinates: geom.arcs.map(poly => poly.map(ringToCoords)) };
    }
    return null;
  }

  const features = obj.geometries
    .map(geom => {
      const geometry = toGeometry(geom);
      if (!geometry) return null;
      return {
        type: 'Feature',
        id: geom.id,
        properties: { ...(geom.properties || {}) },
        geometry
      };
    })
    .filter(Boolean);

  return { type: 'FeatureCollection', features };
}
