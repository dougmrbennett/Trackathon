const Anthropic = require('@anthropic-ai/sdk');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

async function generateListItems(userGoal) {
  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 8192,
    system: `You are a database builder. Given a user's tracking goal, return a JSON array of items.

Each item must have:
- name (string)
- lat (number or null)
- lng (number or null)
- country (string or null)
- city (string or null)
- tags (array of strings)
- geo_type (one of: "country", "state", "city", "place", or null)
- geo_id (string or null): For countries use ISO 3166-1 alpha-2 code (e.g. "FR", "JP", "US"). For US states use ISO 3166-2 format (e.g. "US-CA", "US-TX"). For cities use a slug like "city-paris". For specific places use null.

Examples:
- A countries list item: {"name":"France","lat":46.2,"lng":2.2,"country":"France","city":null,"tags":["europe"],"geo_type":"country","geo_id":"FR"}
- A US states list item: {"name":"California","lat":36.7,"lng":-119.4,"country":"United States","city":null,"tags":["west coast"],"geo_type":"state","geo_id":"US-CA"}
- A cities list item: {"name":"Paris","lat":48.8566,"lng":2.3522,"country":"France","city":"Paris","tags":["europe","capital"],"geo_type":"city","geo_id":"city-paris"}
- A restaurant/landmark: {"name":"Eiffel Tower","lat":48.8584,"lng":2.2945,"country":"France","city":"Paris","tags":["landmark"],"geo_type":"place","geo_id":null}

Be comprehensive and accurate. Return only valid JSON, no explanation, no markdown code blocks.`,
    messages: [
      { role: 'user', content: userGoal }
    ]
  });

  const text = message.content[0].text.trim();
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
