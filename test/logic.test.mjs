import { test } from 'node:test';
import assert from 'node:assert/strict';
import { updates, batteries, offline, outages, summary, when, dur, matcher, radios } from '../src/logic.js';

const S = (state, attributes = {}, last_changed = '2026-12-18T10:00:00Z') => ({ state, attributes, last_changed });

test('Updates: offene zuerst Home Assistant, dann der Rest nach Namen', () => {
  const hass = {
    states: {
      'update.zeta': S('on', { title: 'Zeta', installed_version: '1', latest_version: '2' }),
      'update.home_assistant_core_update': S('on', { title: 'Home Assistant Core', installed_version: '2026.12.2', latest_version: '2026.12.3' }),
      'update.alpha': S('off', { title: 'Alpha' }),
    },
  };
  const u = updates(hass);
  assert.deepEqual(u.pending.map((x) => x.title), ['Home Assistant Core', 'Zeta']);
  assert.equal(u.current, 1);
});

test('Batterien: aufsteigend, je Gerät nur einmal, „schwach“-Melder zählen als leer', () => {
  const hass = {
    states: {
      'sensor.a_batterie': S('40', { device_class: 'battery', unit_of_measurement: '%', friendly_name: 'Fenster Batterie' }),
      'sensor.b_batterie': S('7', { device_class: 'battery', unit_of_measurement: '%', friendly_name: 'Rauchmelder' }),
      'binary_sensor.c_battery_low': S('on', { device_class: 'battery', friendly_name: 'Türschloss' }),
      'sensor.d_batterie': S('unavailable', { device_class: 'battery', unit_of_measurement: '%' }),
    },
  };
  const b = batteries(hass);
  assert.deepEqual(b.map((x) => [x.name, x.level]), [['Türschloss', 5], ['Rauchmelder', 7], ['Fenster', 40]]);
});

test('Nicht erreichbar: nur wenn alle Entitäten eines Geräts weg sind', () => {
  const hass = {
    states: { 'light.a': S('unavailable'), 'sensor.a': S('unavailable'), 'light.b': S('unavailable'), 'sensor.b': S('12') },
    entities: { 'light.a': { device_id: 'A', platform: 'zha' }, 'sensor.a': { device_id: 'A', platform: 'zha' }, 'light.b': { device_id: 'B', platform: 'zha' }, 'sensor.b': { device_id: 'B', platform: 'zha' } },
    devices: { A: { name: 'Lampe A' }, B: { name: 'Lampe B' } },
  };
  const o = offline(hass);
  assert.equal(o.total, 2);
  assert.deepEqual(o.devices.map((d) => [d.name, d.src]), [['Lampe A', 'Zigbee']]);
  assert.deepEqual(radios(hass).map((r) => [r.name, r.devices.length]), [['Zigbee', 2]]);
  assert.equal(offline(hass, matcher(['Lampe *'])).devices.length, 0);
});

test('Internet-Abbrüche aus dem Verlauf', () => {
  const t = (h) => Date.UTC(2026, 11, 18, h) / 1000;
  const o = outages([{ s: 'on', lu: t(1) }, { s: 'off', lu: t(2) }, { s: 'on', lu: t(3) }, { s: 'off', lu: t(5) }], 'on', t(6) * 1000);
  assert.deepEqual(o.map((x) => x.ms / 3600000), [1, 1]);
  assert.equal(o[1].to, null);
});

test('Kopf: Ampel und Text', () => {
  const base = { updates: [], repairs: [], batteries: [], batteryLow: 20, batteryCritical: 10, backup: { last: 1, stale: false, failed: false }, offline: [], internet: { online: true } };
  assert.equal(summary(base).level, 'good');
  assert.equal(summary(base).title, 'Alles in Ordnung');
  const w = summary({ ...base, updates: [{ title: 'Core' }, { title: 'OS' }] });
  assert.equal(w.level, 'warn');
  assert.deepEqual(w.items, ['2 Updates bereit']);
  const b = summary({ ...base, batteries: [{ name: 'Rauchmelder', level: 5 }], internet: { online: false } });
  assert.equal(b.level, 'bad');
  assert.equal(b.title, '2 Dinge brauchen dich');
});

test('Zeiten', () => {
  const now = new Date('2026-12-18T20:00:00+01:00').getTime();
  assert.equal(when(new Date('2026-12-18T03:12:00+01:00').getTime(), now), 'heute 03:12');
  assert.equal(when(new Date('2026-12-19T03:00:00+01:00').getTime(), now), 'morgen 03:00');
  assert.equal(when(new Date('2026-12-17T22:40:00+01:00').getTime(), now), 'gestern 22:40');
  assert.equal(dur(14 * 60000), '14 Min.');
  assert.equal(dur(2 * 86400000 + 3600000), '2 Tagen');
});
