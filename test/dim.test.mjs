import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dimConfig, dimWoken, pauseConfig } from '../src/dim.js';

const hass = (extra = {}, user = 'Panel') => ({ user: { name: user }, states: {}, themes: { theme: 'Nacht', themes: { Nacht: { 'wandpanel-dimmen': '0.45', ...extra }, Tag: {} } } });

test('Dimmen: nur wenn das aktive Theme es verlangt', () => {
  assert.deepEqual(dimConfig(hass(), 1280), { level: 0.45, awake: 60000, wake: [] });
  const day = hass();
  day.themes.theme = 'Tag';
  assert.equal(dimConfig(day, 1280), null);
  assert.equal(dimConfig(undefined, 1280), null);
  assert.equal(dimConfig(hass({ 'wandpanel-dimmen': 'viel' }), 1280), null);
  assert.equal(dimConfig(hass({ 'wandpanel-dimmen': '1' }), 1280).level, 0.9);
});

test('Dimmen: Handys nicht, mit Benutzerliste nur diese Benutzer', () => {
  assert.equal(dimConfig(hass(), 390), null);
  assert.equal(dimConfig(hass({ 'wandpanel-benutzer': 'panel' }, 'Alex'), 1280), null);
  assert.ok(dimConfig(hass({ 'wandpanel-benutzer': 'panel' }), 800));
});

test('Wecker: Klingeln weckt, Neustart und Ausschalten nicht', () => {
  const s = (state) => ({ k: { state } });
  assert.equal(dimWoken(['k'], { k: 'off' }, s('on')), true);
  assert.equal(dimWoken(['k'], { k: '2026-12-21T20:00' }, s('2026-12-21T23:30')), true);
  assert.equal(dimWoken(['k'], { k: 'on' }, s('off')), false);
  assert.equal(dimWoken(['k'], { k: 'unavailable' }, s('on')), false);
  assert.equal(dimWoken(['k'], {}, s('on')), false);
});

const PI = { platform: 'Linux aarch64', userAgent: 'Mozilla/5.0 (X11; Linux aarch64) Chrome' };
const away = (state = 'on') => ({ ...hass({ 'wandpanel-wecker': 'binary_sensor.klingel' }), states: { 'binary_sensor.wandpanel_pause': { state } } });

test('Pause: nur wenn der Sensor an ist', () => {
  assert.deepEqual(pauseConfig(away(), 1280, PI), { level: 1, awake: 300000, wake: ['binary_sensor.klingel'], pause: true });
  for (const s of ['off', 'unavailable', 'unknown']) assert.equal(pauseConfig(away(s), 1280, PI), null);
  assert.equal(pauseConfig(hass(), 1280, PI), null);
  assert.equal(pauseConfig(undefined, 1280, PI), null);
});

test('Pause: nur das Panel, nicht Laptop, Handy oder Tablet', () => {
  assert.equal(pauseConfig(away(), 1440, { platform: 'MacIntel', userAgent: 'Mac' }), null);
  assert.equal(pauseConfig(away(), 1440, { platform: 'Win32', userAgent: 'Windows' }), null);
  assert.equal(pauseConfig(away(), 1200, { platform: 'Linux armv81', userAgent: 'Android 15' }), null);
  assert.equal(pauseConfig(away(), 390, PI), null);
  const h = away();
  h.themes.themes.Tag['wandpanel-benutzer'] = 'Panel';
  assert.ok(pauseConfig(h, 1440, { platform: 'Win32' }));
  h.user.name = 'Alex';
  assert.equal(pauseConfig(h, 1280, PI), null);
});
