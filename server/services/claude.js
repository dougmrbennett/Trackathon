const Anthropic = require('@anthropic-ai/sdk');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

function repairTruncatedJSON(text) {
  // Find the last complete object by locating the last occurrence of "},"  or "}" before end
  // Walk backwards to find the last "}" that closes a complete object
  const lastComplete = text.lastIndexOf('}');
  if (lastComplete === -1) {
    throw new SyntaxError('No complete JSON objects found in response');
  }
  const trimmed = text.slice(0, lastComplete + 1);
  return trimmed + ']';
}

function parseJSON(text) {
  // Strip markdown code blocks if present
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch (firstErr) {
    // Attempt to recover truncated array by closing it after the last complete object
    try {
      const repaired = repairTruncatedJSON(cleaned);
      return JSON.parse(repaired);
    } catch {
      throw firstErr;
    }
  }
}

async function generateListItems(userGoal) {
  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 16000,
    system: `You are a database builder. Given a user's tracking goal, return a JSON array of items. Each item must have: name (string), lat (number or null), lng (number or null), country (string or null), city (string or null), tags (array of strings). CRITICAL: You MUST return the COMPLETE and EXHAUSTIVE list of ALL possible items with NO limit and NO truncation. Do not stop early, do not summarize, do not say "and more". For example, a list of countries must include every sovereign nation, territory, dependency, and entity with limited recognition — all 195+ entries. Include every single item that qualifies, no matter how long the list is. IMPORTANT: Always close the JSON array with a ] at the end — the response must be valid, complete JSON. Return only valid JSON, no explanation, no markdown code blocks.`,
    messages: [
      { role: 'user', content: userGoal }
    ]
  });

  const text = message.content[0].text.trim();
  return parseJSON(text);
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
  return parseJSON(text);
}

module.exports = { generateListItems, suggestListMetadata };
