'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const status = $('status');
  const messages = $('messages');
  const contextSummary = $('contextSummary');
  let mode = 'chat';
  let context = {};
  const cep = window.__adobe_cep__;

  function setStatus(text, online = false) {
    status.textContent = text;
    status.classList.toggle('online', online);
  }

  function addBubble(text, className = 'assistant') {
    const bubble = document.createElement('div');
    bubble.className = `bubble ${className}`;
    bubble.textContent = text;
    messages.appendChild(bubble);
    messages.scrollTop = messages.scrollHeight;
    return bubble;
  }

  function hostCall(expression) {
    return new Promise((resolve, reject) => {
      if (!cep || typeof cep.evalScript !== 'function') return reject(new Error('After Effects CEP host is unavailable.'));
      cep.evalScript(expression, result => {
        if (typeof result === 'string' && result.startsWith('OEA_ERROR:')) reject(new Error(result.slice(10)));
        else resolve(result);
      });
    });
  }

  function quoteForJsx(value) {
    return JSON.stringify(value).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  }

  async function loadHost() {
    if (!cep) return setStatus('Open in After Effects', false);
    try {
      const extensionPath = cep.getSystemPath('extension').replace(/\\/g, '/');
      const escapedPath = extensionPath.replace(/"/g, '\\"');
      await hostCall(`$.evalFile("${escapedPath}/host/host.jsx")`);
      await checkBridge();
    } catch (error) {
      setStatus(error.message, false);
    }
  }

  async function checkBridge() {
    const bridgeToken = $('bridgeToken').value;
    if (!bridgeToken) return setStatus('Enter bridge token', false);
    try {
      const response = await fetch('http://127.0.0.1:8787/health', { headers: { 'x-open-ae-token': bridgeToken } });
      if (!response.ok) throw new Error('Bridge offline or token rejected');
      setStatus('Bridge connected', true);
    } catch {
      setStatus('Bridge offline or token rejected', false);
    }
  }

  $('bridgeToken').addEventListener('input', checkBridge);
  $('provider').addEventListener('change', () => {
    $('model').value = $('provider').value === 'anthropic' ? 'claude-sonnet-4-20250514' : 'gpt-4.1-mini';
  });

  $('chatMode').addEventListener('click', () => setMode('chat'));
  $('agentMode').addEventListener('click', () => setMode('agent'));
  function setMode(nextMode) {
    mode = nextMode;
    $('chatMode').classList.toggle('active', mode === 'chat');
    $('agentMode').classList.toggle('active', mode === 'agent');
  }

  $('contextButton').addEventListener('click', async () => {
    try {
      const raw = await hostCall('OpenAeAgent.getContext()');
      context = JSON.parse(raw);
      const layers = context.layers?.length ? `${context.layers.length} layer(s)` : 'no layers';
      contextSummary.textContent = context.compName ? `${context.compName} · ${layers}` : 'No active composition.';
    } catch (error) {
      addBubble(error.message, 'assistant error');
    }
  });

  function renderAction(action) {
    const card = document.createElement('div');
    card.className = 'action-card';
    const description = document.createElement('p');
    description.textContent = action.type === 'create_text'
      ? `Create text layer: “${action.args.text.slice(0, 80)}${action.args.text.length > 80 ? '…' : ''}”`
      : `Create solid “${action.args.name}” (${action.args.color})`;
    const button = document.createElement('button');
    button.className = 'run-action';
    button.type = 'button';
    button.textContent = 'Review & run';
    button.addEventListener('click', async () => {
      if (!window.confirm(`${description.textContent}? This will change the active composition.`)) return;
      button.disabled = true;
      try {
        const args = action.args;
        const expression = action.type === 'create_text'
          ? `OpenAeAgent.createText(${quoteForJsx(args.text)})`
          : `OpenAeAgent.createSolid(${quoteForJsx(args.name)}, ${quoteForJsx(args.color)})`;
        const result = await hostCall(expression);
        addBubble(typeof result === 'string' && result ? result : 'Action applied.', 'assistant');
      } catch (error) {
        addBubble(error.message, 'assistant error');
        button.disabled = false;
      }
    });
    card.append(description, button);
    messages.appendChild(card);
  }

  $('promptForm').addEventListener('submit', async event => {
    event.preventDefault();
    const prompt = $('prompt').value.trim();
    const apiKey = $('apiKey').value;
    const bridgeToken = $('bridgeToken').value;
    if (!prompt) return;
    if (!bridgeToken) return addBubble('Enter the bridge pairing token from the bridge terminal.', 'assistant error');
    if (!apiKey) return addBubble('Enter your provider API key first. It is not saved by this panel.', 'assistant error');
    addBubble(prompt, 'user');
    $('prompt').value = '';
    $('sendButton').disabled = true;
    const waiting = addBubble('Thinking…');
    try {
      const response = await fetch('http://127.0.0.1:8787/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-open-ae-token': bridgeToken },
        body: JSON.stringify({
          provider: $('provider').value,
          apiKey,
          model: $('model').value.trim(),
          prompt,
          context,
          mode
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Bridge returned HTTP ${response.status}.`);
      waiting.textContent = result.reply || 'No response text.';
      for (const action of result.actions || []) renderAction(action);
      messages.scrollTop = messages.scrollHeight;
    } catch (error) {
      waiting.textContent = error.message;
      waiting.classList.add('error');
    } finally {
      $('sendButton').disabled = false;
    }
  });

  loadHost();
  window.setInterval(checkBridge, 15000);
})();
