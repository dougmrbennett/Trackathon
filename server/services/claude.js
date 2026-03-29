const Anthropic = require('@anthropic-ai/sdk');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

/**
 * Attempt to repair a truncated JSON array by finding the last complete object
 * and closing the array. Handles both cut-off arrays and cut-off objects.
 */
function repairTruncatedJsonArray(text) {
  // Find the last complete } in the text
  const lastBrace = text.lastIndexOf('}');
  if (lastBrace === -1) {
    throw new Error('No complete JSON object found in response');
  }

  // Truncate everything after the last complete } and close the array
  const repaired = text.slice(0, lastBrace + 1) + ']';
  return JSON.parse(repaired);
}

function parseListResponse(text) {
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();

  // First try direct parse
  try {
    return JSON.parse(cleaned);
  } catch (e) {
    // Try repair: find last complete object, strip everything after, close array
    try {
      return repairTruncatedJsonArray(cleaned);
    } catch (repairErr) {
      throw new Error(`JSON parse failed and repair failed: ${e.message}`);
    }
  }
}

async function generateListItems(userGoal) {
  // First attempt: full item schema
  try {
    const message = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 32000,
      system: `You are a database builder. Given a user's tracking goal, return a JSON array of items. Each item must have: name (string), lat (number or null), lng (number or null), country (string or null), city (string or null), tags (array of strings). Be comprehensive and accurate. Return only valid JSON, no explanation, no markdown code blocks.`,
      messages: [
        { role: 'user', content: userGoal }
      ]
    });

    const text = message.content[0].text.trim();
    const items = parseListResponse(text);
    console.log(`[claude] generateListItems: successfully parsed ${items.length} items (full schema)`);
    return items;
  } catch (err) {
    console.warn(`[claude] Full list generation failed (${err.message}), retrying with minimal fields...`);
  }

  // Fallback: request only name + coordinates, then fill defaults
  const fallbackMessage = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 32000,
    system: `You are a database builder. Given a user's tracking goal, return a JSON array of items using ONLY the minimal required fields: name (string), lat (number or null), lng (number or null). Omit all other fields to stay within the token limit. Be comprehensive. Return only valid JSON, no explanation, no markdown code blocks.`,
    messages: [
      { role: 'user', content: userGoal }
    ]
  });

  const fallbackText = fallbackMessage.content[0].text.trim();
  const minimalItems = parseListResponse(fallbackText);

  // Fill in missing fields with defaults
  const items = minimalItems.map(item => ({
    name: item.name,
    lat: item.lat ?? null,
    lng: item.lng ?? null,
    country: null,
    city: null,
    tags: []
  }));

  console.log(`[claude] generateListItems: successfully parsed ${items.length} items (minimal fallback)`);
  return items;
}

async function suggestListMetadata(userGoal) {
  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 512,
    system: `You are a list metadata generator. Given a user's tracking goal, return a JSON object with: name (string, concise list name), description (string, 1-2 sentences), category (one of: geographic, food, culture, sports, entertainment, nature, history, other). Return only valid JSON, no explanation, no markdown code blocks.`,
    messages: [
      { role: 'user', content: userGoal }
    ]
  });

  const text = message.content[0].text.trim();
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  return JSON.parse(cleaned);
}

module.exports = { generateListItems, suggestListMetadata };
