const Anthropic = require('@anthropic-ai/sdk');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

async function generateListItems(userGoal) {
  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 8000,
    system: `You are a database builder. Given a user's tracking goal, return a JSON array of items. Each item must have: name (string), lat (number or null), lng (number or null), country (string or null), city (string or null), tags (array of strings). CRITICAL: You MUST return the COMPLETE and EXHAUSTIVE list of ALL possible items with NO limit and NO truncation. Do not stop early, do not summarize, do not say "and more". For example, a list of countries must include every sovereign nation, territory, dependency, and entity with limited recognition — all 195+ entries. Include every single item that qualifies, no matter how long the list is. Return only valid JSON, no explanation, no markdown code blocks.`,
    messages: [
      { role: 'user', content: userGoal }
    ]
  });

  const text = message.content[0].text.trim();
  // Strip markdown code blocks if present
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  return JSON.parse(cleaned);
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
