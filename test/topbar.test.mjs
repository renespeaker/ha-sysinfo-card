import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hidesSearch } from '../src/topbar.js';

test('Kopfleiste: Wall Panel und Handys ohne Lupe und Sprechblase', () => {
  assert.equal(hidesSearch(1280, { platform: 'Linux aarch64', userAgent: 'Mozilla/5.0 (X11; Linux aarch64; rv:140.0) Gecko/20100101 Firefox/140.0' }), true);
  assert.equal(hidesSearch(393, { platform: 'iPhone', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) Mobile/15E148 Home Assistant' }), true);
  assert.equal(hidesSearch(412, { platform: 'Linux armv81', userAgent: 'Mozilla/5.0 (Linux; Android 16; Pixel 9) Chrome/140 Mobile Safari/537.36' }), true);
});

test('Kopfleiste: Laptop und Tablet unverändert, auch im schmalen Fenster', () => {
  assert.equal(hidesSearch(1440, { platform: 'MacIntel', userAgent: 'Macintosh' }), false);
  assert.equal(hidesSearch(400, { platform: 'Win32', userAgent: 'Windows NT 10.0' }), false);
  assert.equal(hidesSearch(1200, { platform: 'Linux armv81', userAgent: 'Mozilla/5.0 (Linux; Android 16; SM-X710) Safari/537.36' }), false);
  assert.equal(hidesSearch(1200, undefined), false);
});
