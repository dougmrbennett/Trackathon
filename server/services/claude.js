const Anthropic = require('@anthropic-ai/sdk');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

function parseJSON(rawText) {
  try {
    const cleaned = rawText.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
    return JSON.parse(cleaned);
  } catch (err) {
    console.log('[claude] Parse error on text:', rawText, 'Error:', err);
    throw err;
  }
}

async function estimateListCount(userGoal) {
  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 64,
    system: `You are a list size estimator. Given a user's tracking goal, return only a single integer representing how many items a comprehensive list would contain. No explanation, just the number.`,
    messages: [
      { role: 'user', content: userGoal }
    ]
  });
  const rawText = message.content[0].text;
  console.log('[claude] Raw API response (estimateListCount):', rawText);
  const num = parseInt(rawText.trim(), 10);
  return isNaN(num) ? 50 : num;
}

async function fetchItemNames(userGoal) {
  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 8192,
    system: `You are a list builder. Given a user's tracking goal, return a comprehensive JSON array of item names only. Format: [{"name": "Item Name"}, ...]. Be exhaustive and include all relevant items. Return only valid JSON, no explanation, no markdown code blocks.`,
    messages: [
      { role: 'user', content: userGoal }
    ]
  });
  const rawText = message.content[0].text;
  console.log('[claude] Raw API response (fetchItemNames):', rawText);
  console.log('[claude] stop_reason:', message.stop_reason);
  return parseJSON(rawText);
}

async function enrichChunk(names, userGoal, chunkIndex, totalChunks) {
  const nameList = names.map(n => n.name).join('\n');
  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 4096,
    system: `You are a geographic metadata enricher. Given a list of item names related to a tracking goal, return a JSON array with full metadata for each item. Each item must have: name (string), lat (number or null), lng (number or null), country (string or null), city (string or null), geo_type (string or null, e.g. "country", "city", "landmark", "region"), geo_id (string or null, a unique identifier slug), tags (array of strings). Return only valid JSON array, same order as input, no explanation, no markdown code blocks.`,
    messages: [
      {
        role: 'user',
        content: `Tracking goal: ${userGoal}\n\nEnrich these items with full metadata:\n${nameList}`
      }
    ]
  });
  const rawText = message.content[0].text;
  console.log(`[claude] Raw API response (enrichChunk ${chunkIndex + 1}/${totalChunks}):`, rawText);
  console.log(`[claude] stop_reason (enrichChunk ${chunkIndex + 1}/${totalChunks}):`, message.stop_reason);
  const enriched = parseJSON(rawText);
  console.log(`[claude] Chunk ${chunkIndex + 1}/${totalChunks} enriched (${enriched.length} items)`);
  return enriched;
}

async function generateListItems(userGoal) {
  const estimatedCount = await estimateListCount(userGoal);
  console.log(`[claude] Estimated ${estimatedCount} items for: ${userGoal}`);

  let names = await fetchItemNames(userGoal);

  if (names.length < estimatedCount * 0.8) {
    console.log(`[claude] Got only ${names.length}/${estimatedCount} expected names, retrying...`);
    names = await fetchItemNames(userGoal);
  }

  const chunkSize = 50;
  const chunks = [];
  for (let i = 0; i < names.length; i += chunkSize) {
    chunks.push(names.slice(i, i + chunkSize));
  }

  console.log(`[claude] Got ${names.length} item names, enriching in ${chunks.length} chunks...`);

  const enrichedChunks = [];
  for (let i = 0; i < chunks.length; i++) {
    const enriched = await enrichChunk(chunks[i], userGoal, i, chunks.length);
    enrichedChunks.push(...enriched);
  }

  return enrichedChunks;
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
  const rawText = message.content[0].text;
  console.log('[claude] Raw API response (suggestListMetadata):', rawText);
  return parseJSON(rawText);
}

module.exports = { generateListItems, suggestListMetadata };
