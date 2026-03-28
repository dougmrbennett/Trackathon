const Anthropic = require('@anthropic-ai/sdk');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

function parseJSON(text) {
  // 1. Try to extract from a markdown code block anywhere in the response
  const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (codeBlockMatch) {
    try {
      return JSON.parse(codeBlockMatch[1].trim());
    } catch (e) {
      // fall through to other strategies
    }
  }

  // 2. Try parsing the raw text directly
  try {
    return JSON.parse(text);
  } catch (e) {
    // fall through
  }

  // 3. Extract the outermost JSON array or object from the text
  const arrayMatch = text.match(/(\[[\s\S]*\])/);
  if (arrayMatch) {
    try {
      return JSON.parse(arrayMatch[1]);
    } catch (e) {
      // fall through
    }
  }

  const objectMatch = text.match(/(\{[\s\S]*\})/);
  if (objectMatch) {
    try {
      return JSON.parse(objectMatch[1]);
    } catch (e) {
      // fall through
    }
  }

  throw new Error(`Failed to parse JSON from Claude response. Raw text: ${text.slice(0, 200)}`);
}

async function generateListItems(userGoal) {
  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 8192,
    system: `You are a database builder. Given a user's tracking goal, return a JSON array of items. Each item must have: name (string), lat (number or null), lng (number or null), country (string or null), city (string or null), tags (array of strings). Be comprehensive and accurate. Return only valid JSON, no explanation, no markdown code blocks.`,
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
