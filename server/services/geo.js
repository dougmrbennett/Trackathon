'use strict';

const db = require('../db/database');

/**
 * Returns all ancestor places up the hierarchy for a given geo_id,
 * ordered from immediate parent to continent.
 * e.g. "geonames-5368361" → [California, United States, North America]
 */
function getAncestors(geo_id) {
  const ancestors = [];
  let currentId = geo_id;
  const visited = new Set();

  while (currentId) {
    if (visited.has(currentId)) break; // cycle guard
    visited.add(currentId);

    const place = db.prepare(
      'SELECT geo_id, name, ascii_name, level, parent_geo_id, lat, lng, iso2, population FROM geo_places WHERE geo_id = ?'
    ).get(currentId);

    if (!place) break;

    if (place.parent_geo_id) {
      const parent = db.prepare(
        'SELECT geo_id, name, ascii_name, level, parent_geo_id, lat, lng, iso2, population FROM geo_places WHERE geo_id = ?'
      ).get(place.parent_geo_id);

      if (parent) {
        ancestors.push(parent);
        currentId = parent.parent_geo_id;
      } else {
        break;
      }
    } else {
      break;
    }
  }

  return ancestors;
}

/**
 * Returns all children of a place at a given level.
 * e.g. getDescendants('US-CA', 'city') → all cities in California
 *
 * For direct children: level is one step below parent (e.g. state → city).
 * For deeper hierarchies the function walks the tree, which can be expensive —
 * use with caution on large result sets.
 */
function getDescendants(geo_id, level, limit = 500) {
  // Direct children at the requested level
  const direct = db.prepare(
    'SELECT geo_id, name, ascii_name, level, parent_geo_id, lat, lng, iso2, population FROM geo_places WHERE parent_geo_id = ? AND level = ? LIMIT ?'
  ).all(geo_id, level, limit);

  if (direct.length) return direct;

  // Walk one level down if no direct children at requested level
  const children = db.prepare(
    'SELECT geo_id FROM geo_places WHERE parent_geo_id = ? LIMIT 200'
  ).all(geo_id);

  if (!children.length) return [];

  const results = [];
  for (const child of children) {
    if (results.length >= limit) break;
    const deeper = db.prepare(
      'SELECT geo_id, name, ascii_name, level, parent_geo_id, lat, lng, iso2, population FROM geo_places WHERE parent_geo_id = ? AND level = ? LIMIT ?'
    ).all(child.geo_id, level, limit - results.length);
    results.push(...deeper);
  }

  return results;
}

/**
 * Walks up the hierarchy from geo_id and finds any unvisited items in the
 * user's tracked lists that match ancestor geo_ids.
 * Used for the rollup suggestion toast.
 */
function findMatchingUserListItems(userId, geo_id) {
  const ancestors = getAncestors(geo_id);
  if (!ancestors.length) return [];

  const ancestorIds = ancestors.map(a => a.geo_id);
  const placeholders = ancestorIds.map(() => '?').join(',');

  const items = db.prepare(`
    SELECT
      mli.id,
      mli.name,
      mli.geo_place_id,
      mli.master_list_id,
      ml.name  AS list_name,
      ul.id    AS user_list_id,
      gp.level AS geo_level,
      gp.name  AS geo_name
    FROM master_list_items mli
    JOIN master_lists ml ON ml.id = mli.master_list_id
    JOIN user_lists ul ON ul.master_list_id = mli.master_list_id AND ul.user_id = ?
    LEFT JOIN user_list_items uli ON uli.master_list_item_id = mli.id AND uli.user_list_id = ul.id
    LEFT JOIN geo_places gp ON gp.geo_id = mli.geo_place_id
    WHERE mli.geo_place_id IN (${placeholders})
      AND uli.id IS NULL
  `).all(userId, ...ancestorIds);

  return items;
}

/**
 * Looks up a place by name in geo_places.
 * Returns the best match (highest population, or exact name match first).
 * Optionally filter by country ISO2 for disambiguation.
 */
function lookupByName(name, countryIso2 = null) {
  if (!name) return null;

  const nameLower = name.toLowerCase().trim();

  if (countryIso2) {
    // Try exact match within country hierarchy first
    const exact = db.prepare(`
      SELECT gp.*
      FROM geo_places gp
      WHERE (LOWER(gp.ascii_name) = ? OR LOWER(gp.name) = ?)
        AND (
          gp.iso2 = ?
          OR gp.parent_geo_id = ?
          OR gp.parent_geo_id IN (
            SELECT geo_id FROM geo_places WHERE parent_geo_id = ?
          )
        )
      ORDER BY gp.population DESC NULLS LAST
      LIMIT 1
    `).get(nameLower, nameLower, countryIso2, countryIso2, countryIso2);
    if (exact) return exact;
  }

  // Fallback: global search by name
  return db.prepare(`
    SELECT * FROM geo_places
    WHERE LOWER(ascii_name) = ? OR LOWER(name) = ?
    ORDER BY population DESC NULLS LAST
    LIMIT 1
  `).get(nameLower, nameLower);
}

module.exports = { getAncestors, getDescendants, findMatchingUserListItems, lookupByName };
