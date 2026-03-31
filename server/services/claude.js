const Anthropic = require('@anthropic-ai/sdk');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

async function estimateListCount(userGoal) {
  const message = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 16,
    messages: [
      { role: 'user', content: `How many items should a complete list of ${userGoal} have? Reply with just a number.` }
    ]
  });
  const num = parseInt(message.content[0].text.trim().replace(/[^0-9]/g, ''), 10);
  return isNaN(num) ? 100 : num;
}

function parseListResponse(text) {
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  return JSON.parse(cleaned);
}

async function fetchList(userGoal, estimatedCount, forceful = false, actualCount = null) {
  const systemPrompt = `You are a precise database generator. Your ONLY job is to return a complete, exhaustive JSON array. Never truncate. Never summarize. Never stop early. Each item must have: name (string), lat (number or null), lng (number or null), country (string or null), city (string or null), tags (array of strings). Return only valid JSON array, no explanation, no markdown code blocks.`;

  let userMessage;
  if (forceful && actualCount !== null) {
    userMessage = `Your previous response only had ${actualCount} items but there should be ${estimatedCount}. Return the COMPLETE list this time, starting from the beginning.\n\nGenerate the COMPLETE list for: ${userGoal}. This list should have approximately ${estimatedCount} items. Return ALL of them. Do not stop until the JSON array is complete and closed with ]`;
  } else {
    userMessage = `Generate the COMPLETE list for: ${userGoal}. This list should have approximately ${estimatedCount} items. Return ALL of them. Do not stop until the JSON array is complete and closed with ]`;
  }

  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 16000,
    system: systemPrompt,
    messages: [
      { role: 'user', content: userMessage }
    ]
  });

  return message.content[0].text.trim();
}

async function generateListItems(userGoal) {
  const estimatedCount = await estimateListCount(userGoal);

  const text = await fetchList(userGoal, estimatedCount);
  let items = parseListResponse(text);

  if (items.length < estimatedCount * 0.8) {
    const retryText = await fetchList(userGoal, estimatedCount, true, items.length);
    items = parseListResponse(retryText);
  }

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
