'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { actionIsValid, parsePlan, tokenMatches } = require('../bridge/server.js');

test('agent action allowlist accepts only bounded text and solid actions', () => {
  assert.equal(actionIsValid({ type: 'create_text', args: { text: 'Hello' } }), true);
  assert.equal(actionIsValid({ type: 'create_solid', args: { name: 'Background', color: '#aabbcc' } }), true);
  assert.equal(actionIsValid({ type: 'execute_code', args: { code: 'app.quit()' } }), false);
  assert.equal(actionIsValid({ type: 'create_text', args: { text: 'x'.repeat(501) } }), false);
  assert.equal(actionIsValid({ type: 'create_solid', args: { name: 'Solid', color: 'red' } }), false);
});

test('parsePlan drops unsupported actions and caps the action count', () => {
  const plan = parsePlan(JSON.stringify({
    reply: 'Ready',
    actions: [
      { type: 'create_text', args: { text: 'Title' } },
      { type: 'delete_project', args: {} },
      ...Array.from({ length: 5 }, (_, i) => ({ type: 'create_solid', args: { name: `Solid ${i}`, color: '#112233' } }))
    ]
  }));
  assert.equal(plan.reply, 'Ready');
  assert.equal(plan.actions.length, 4);
  assert.equal(plan.actions.every(action => ['create_text', 'create_solid'].includes(action.type)), true);
});

test('pairing token comparison rejects missing and unequal tokens', () => {
  assert.equal(tokenMatches('a'.repeat(32), 'a'.repeat(32)), true);
  assert.equal(tokenMatches('a'.repeat(32), 'b'.repeat(32)), false);
  assert.equal(tokenMatches(undefined, 'a'.repeat(32)), false);
});
