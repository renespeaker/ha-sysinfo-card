import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dimConfig, dimWoken, themeKey } from '../src/dim.js';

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

test('Design-Kennung: ändert sich bei anderem Theme und bei hell/dunkel', () => {
  const k = (theme, darkMode) => themeKey({ themes: { theme, darkMode } });
  assert.equal(k('A', true), k('A', true));
  assert.notEqual(k('A', true), k('B', true));
  assert.notEqual(k('A', true), k('A', false));
  assert.equal(themeKey(undefined), null);
});
