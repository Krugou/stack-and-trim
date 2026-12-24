import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pickLanguage } from '../src/i18n.ts';

test('language: saved choice, then browser preference, then English', () => {
  assert.equal(pickLanguage('en', ['fi-FI']), 'en');
  assert.equal(pickLanguage(null, ['fi-FI', 'en']), 'fi');
  assert.equal(pickLanguage(null, ['sv-SE', 'fi', 'en']), 'fi');
  assert.equal(pickLanguage('xx', ['sv']), 'en');
});
