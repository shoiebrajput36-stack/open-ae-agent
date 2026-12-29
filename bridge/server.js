'use strict';

const crypto = require('node:crypto');
const http = require('node:http');

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT || 8787);
const MAX_BODY_BYTES = 24 * 1024;
const ALLOWED_ORIGINS = new Set(['null']);
const BRIDGE_TOKEN = process.env.OEA_BRIDGE_TOKEN || crypto.randomBytes(32).toString('hex');
if (BRIDGE_TOKEN.length < 32) throw new Error('OEA_BRIDGE_TOKEN must be at least 32 characters.');

const ACTIONS = new Set(['create_text', 'create_solid']);

function sendJson(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'access-control-allow-origin': 'null',
    'vary': 'origin'
  });
  res.end(body);
}

function tokenMatches(supplied, expected) {
  if (typeof supplied !== 'string' || typeof expected !== 'string') return false;
  const suppliedBytes = Buffer.from(supplied);
  const expectedBytes = Buffer.from(expected);
  return suppliedBytes.length === expectedBytes.length && crypto.timingSafeEqual(suppliedBytes, expectedBytes);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', chunk => {
      body += chunk;
      if (Buffer.byteLength(body) > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Request body is too large.'), { status: 413 }));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(Object.assign(new Error('Request body must be valid JSON.'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function actionIsValid(action) {
  if (!action || typeof action !== 'object' || !ACTIONS.has(action.type)) return false;
  const args = action.args;
  if (!args || typeof args !== 'object') return false;
  if (action.type === 'create_text') {
    return typeof args.text === 'string' && args.text.trim().length > 0 && args.text.length <= 500;
  }
  return typeof args.name === 'string' && args.name.trim().length > 0 && args.name.length <= 120 &&
    typeof args.color === 'string' && /^#[0-9a-f]{6}$/i.test(args.color);
}

function parsePlan(text) {
  const stripped = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    const parsed = JSON.parse(stripped);
    if (!parsed || typeof parsed !== 'object') return { reply: text, actions: [] };
    return {
      reply: typeof parsed.reply === 'string' ? parsed.reply.slice(0, 4000) : text.slice(0, 4000),
      actions: Array.isArray(parsed.actions) ? parsed.actions.filter(actionIsValid).slice(0, 4) : []
    };
  } catch {
    return { reply: text.slice(0, 4000), actions: [] };
  }
}

async function callAnthropic(apiKey, model, prompt, context, mode) {
  const system = makeSystemPrompt(context, mode);
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model,
      max_tokens: 1200,
      system,
      messages: [{ role: 'user', content: prompt }]
    }),
    signal: AbortSignal.timeout(60000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(providerError(data, response.status));
  return (data.content || []).filter(item => item.type === 'text').map(item => item.text).join('\n');
}

async function callOpenAI(apiKey, model, prompt, context, mode) {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      max_completion_tokens: 1200,
      messages: [
        { role: 'system', content: makeSystemPrompt(context, mode) },
        { role: 'user', content: prompt }
      ]
    }),
    signal: AbortSignal.timeout(60000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(providerError(data, response.status));
  return data.choices?.[0]?.message?.content || '';
}

function providerError(data, status) {
  const message = data?.error?.message;
  return typeof message === 'string' ? `AI provider returned ${status}: ${message.slice(0, 300)}` : `AI provider returned HTTP ${status}.`;
}

function makeSystemPrompt(context, mode) {
  const actionsRule = mode === 'agent'
    ? 'Return one JSON object only: {"reply":"brief explanation","actions":[...]}. Allowed actions: {"type":"create_text","args":{"text":"..."}} or {"type":"create_solid","args":{"name":"...","color":"#RRGGBB"}}. Propose no more than four actions. Never claim an action has already run. Do not output code.'
    : 'Reply in concise plain text. Do not propose executable actions or code.';
  return `You assist with Adobe After Effects. You cannot see or change the project unless the user explicitly applies a proposed action in the panel. ${actionsRule}\n\nOptional composition context:\n${JSON.stringify(context || {})}`;
}

const server = http.createServer(async (req, res) => {
  const host = req.headers.host;
  const origin = req.headers.origin;
  if (host !== `127.0.0.1:${PORT}` || (origin && !ALLOWED_ORIGINS.has(origin))) {
    sendJson(res, 403, { error: 'Request origin or host is not allowed.' });
    return;
  }
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'access-control-allow-origin': 'null',
      'access-control-allow-methods': 'POST, GET, OPTIONS',
      'access-control-allow-headers': 'content-type, x-open-ae-token',
      'vary': 'origin'
    });
    res.end();
    return;
  }
  if (!tokenMatches(req.headers['x-open-ae-token'], BRIDGE_TOKEN)) {
    sendJson(res, 401, { error: 'Enter the bridge pairing token shown in the bridge terminal.' });
    return;
  }
  if (req.method === 'GET' && req.url === '/health') {
    sendJson(res, 200, { ok: true });
    return;
  }
  if (req.method !== 'POST' || req.url !== '/chat') {
    sendJson(res, 404, { error: 'Not found.' });
    return;
  }

  try {
    const input = await readJson(req);
    const { provider, apiKey, model, prompt, context, mode } = input || {};
    if (!['anthropic', 'openai'].includes(provider)) throw Object.assign(new Error('Choose a supported provider.'), { status: 400 });
    if (typeof apiKey !== 'string' || apiKey.length < 8 || apiKey.length > 300) throw Object.assign(new Error('Enter a valid API key.'), { status: 400 });
    if (typeof model !== 'string' || !model.trim() || model.length > 120) throw Object.assign(new Error('Enter a model name.'), { status: 400 });
    if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 8000) throw Object.assign(new Error('Prompt must be 1–8000 characters.'), { status: 400 });
    if (!['chat', 'agent'].includes(mode)) throw Object.assign(new Error('Choose Chat or Agent mode.'), { status: 400 });
    const contextJson = JSON.stringify(context || {});
    if (contextJson.length > 8000) throw Object.assign(new Error('Composition context is too large.'), { status: 400 });

    const text = provider === 'anthropic'
      ? await callAnthropic(apiKey, model, prompt, context, mode)
      : await callOpenAI(apiKey, model, prompt, context, mode);
    sendJson(res, 200, parsePlan(text));
  } catch (error) {
    sendJson(res, error.status || 502, { error: error.message || 'The AI request failed.' });
  }
});

if (require.main === module) {
  server.listen(PORT, HOST, () => {
    console.log(`Open AE Agent bridge listening on http://${HOST}:${PORT}`);
    console.log(`Bridge pairing token (enter in panel): ${BRIDGE_TOKEN}`);
  });
}

module.exports = { actionIsValid, parsePlan, tokenMatches };
