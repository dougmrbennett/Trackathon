const Anthropic = require('@anthropic-ai/sdk');
const { lookupByName } = require('./geo');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

async function generateListItems(userGoal, category = 'other') {
  const isGeo = category === 'geographic';

  let systemPrompt;
  let userPrompt;

  if (isGeo) {
    systemPrompt = `You are a database builder. Given a user's tracking goal for a geographic list, return a JSON array of location names. Each item must have: name (string, the place name exactly as commonly known), country (ISO 2-letter country code, e.g. "US"), tags (array of strings). Be comprehensive and accurate. Return only valid JSON array, no explanation, no markdown code blocks.`;
    userPrompt = userGoal;
  } else {
    systemPrompt = `You are a database builder. Given a user's tracking goal, return a JSON array of items. Each item must have: name (string), lat (number or null), lng (number or null), country (string or null), city (string or null), tags (array of strings). Be comprehensive and accurate. Return only valid JSON, no explanation, no markdown code blocks.`;
    userPrompt = userGoal;
  }

  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 8192,
    system: systemPrompt,
    messages: [{ role: 'user', content: userPrompt }],
  });

  const text = message.content[0].text.trim();
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  const aiItems = JSON.parse(cleaned);

  if (!isGeo) return aiItems;

  // For geographic lists, look up each item in geo_places to get
  // authoritative geo_id, lat, lng, level, and parent
  return aiItems.map((item) => {
    const countryHint = item.country || null;
    const match = lookupByName(item.name, countryHint);

    if (match) {
      return {
        name: item.name,
        lat: match.lat ?? null,
        lng: match.lng ?? null,
        country: match.iso2 ?? countryHint ?? null,
        city: match.level === 'city' || match.level === 'town' ? match.name : null,
        tags: item.tags || [],
        geo_place_id: match.geo_id,
      };
    }

    // Fallback: no match in geo_places — keep AI-provided data (lat/lng will be null for geo lists)
    return {
      name: item.name,
      lat: item.lat ?? null,
      lng: item.lng ?? null,
      country: countryHint,
      city: null,
      tags: item.tags || [],
      geo_place_id: null,
    };
  });
}

async function suggestListMetadata(userGoal) {
  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 512,
    system: `You are a list metadata generator. Given a user's tracking goal, return a JSON object with: name (string, concise list name), description (string, 1-2 sentences), category (one of: geographic, food, culture, sports, entertainment, nature, history, other). Return only valid JSON, no explanation, no markdown code blocks.`,
    messages: [{ role: 'user', content: userGoal }],
  });

  const text = message.content[0].text.trim();
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  return JSON.parse(cleaned);
}

module.exports = { generateListItems, suggestListMetadata };
