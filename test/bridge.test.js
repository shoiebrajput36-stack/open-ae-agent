'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const serverSource = require('node:fs').readFileSync(require('node:path').join(__dirname, '../bridge/server.js'), 'utf8');

// Keep the bridge's action allowlist and input validation visible to regression tests.
test('agent action allowlist excludes arbitrary script execution', () => {
  assert.match(serverSource, /new Set\(\['create_text', 'create_solid'\]\)/);
  assert.doesNotMatch(serverSource, /new Set\([^\n]*eval|execute_code|run_script/);
});

test('solid actions require a six-digit hex color and bounded name', () => {
  assert.match(serverSource, /\^#\[0-9a-f\]\{6\}\$/i);
  assert.match(serverSource, /args\.name\.length <= 120/);
});
