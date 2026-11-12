import test from 'node:test';
import assert from 'node:assert/strict';
import { apiOrigin } from '../lib/api-origin.mjs';
test('API URL is an origin; suffixes, credentials and insecure production values fail', () => {
  assert.equal(apiOrigin(undefined), 'http://localhost:5000');
  assert.equal(apiOrigin('https://api.example.test/'), 'https://api.example.test');
  for (const value of ['https://api.example.test/api', 'https://api.example.test?key=private', 'https://' + 'user:private@example.test']) {
    assert.throws(() => apiOrigin(value));
  }
  assert.throws(() => apiOrigin(undefined, true));
  assert.throws(() => apiOrigin('http://api.example.test', true));
});
