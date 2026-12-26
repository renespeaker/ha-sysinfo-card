import { test } from 'node:test';
import assert from 'node:assert/strict';
import { updates, batteries, offline, outages, summary, when, dur, matcher, radios, synology, coordinator, diskPercent, network, groupUpdates, storage, fmtRate } from '../src/logic.js';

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
  const hot = (temp) => summary({ ...base, panel: { name: 'Wall Panel', online: true, temp } });
  assert.deepEqual(hot(83.6).items, ['Wall Panel 84 °C heiß']);
  assert.equal(hot(83.6).level, 'bad');
  assert.equal(hot(79).level, 'good');
  assert.equal(hot(null).level, 'good');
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

test('NAS, Koordinator, Festplatte, Netz, Bündeln', () => {
  const states = {};
  const entities = {};
  const devices = { n: { name: 'NAS' }, d1: { name: 'NAS (Drive 1)' }, v1: { name: 'NAS (Volume 1)' }, z: { name: 'SLZB' } };
  const e = (id, s, platform, dev, tk, attrs = {}) => {
    states[id] = { state: String(s), attributes: attrs };
    entities[id] = { platform, device_id: dev, translation_key: tk };
  };
  e('sensor.cpu', 7, 'synology_dsm', 'n', 'cpu_total_load');
  e('sensor.temp', 44, 'synology_dsm', 'n', undefined, { device_class: 'temperature' });
  e('sensor.v1', 'normal', 'synology_dsm', 'v1', 'volume_status');
  e('sensor.v1p', 91, 'synology_dsm', 'v1', 'volume_percentage_used');
  e('sensor.d1', 'normal', 'synology_dsm', 'd1', 'disk_status');
  e('binary_sensor.d1bad', 'on', 'synology_dsm', 'd1', 'disk_exceed_bad_sector_thr');
  e('sensor.d1t', 39, 'synology_dsm', 'd1', undefined, { device_class: 'temperature' });
  for (let i = 0; i < 3; i++) e(`update.p${i}`, 'on', 'synology_dsm', 'n');
  e('binary_sensor.eth', 'off', 'smlight', 'z', 'ethernet');
  e('sensor.zt', 52, 'smlight', 'z', 'zigbee_temperature');
  e('sensor.belegt', 40, 'systemmonitor', null, 'disk_use', { unit_of_measurement: 'GiB' });
  e('sensor.frei', 160, 'systemmonitor', null, 'disk_free');
  e('sensor.belegt_mnt', 9, 'systemmonitor', null, 'disk_use');
  e('sensor.frei_mnt', 1, 'systemmonitor', null, 'disk_free');
  e('sensor.in_enp6s18', 1.5, 'systemmonitor', null, 'throughput_network_in', { unit_of_measurement: 'MB/s' });
  e('sensor.in_docker0', 9, 'systemmonitor', null, 'throughput_network_in');
  const hass = { states, entities, devices };
  const nas = synology(hass);
  assert.equal(nas.temp, 44);
  assert.equal(nas.volumes[0].name, 'Volume 1');
  assert.equal(nas.volumes[0].pct, 91);
  assert.equal(nas.drives[0].name, 'Laufwerk 1');
  assert.equal(nas.drives[0].badSectors, true);
  assert.equal(nas.drives[0].temp, 39);
  const z = coordinator(hass);
  assert.equal(z.online, false);
  assert.equal(z.zigbee, 52);
  assert.equal(diskPercent(hass).pct, 20);
  assert.equal(network(hass).in, 1.5);
  const g = groupUpdates(hass, [{ id: 'update.p0', title: 'A' }, { id: 'update.p1', title: 'B' }, { id: 'update.p2', title: 'C' }, { id: 'update.core', title: 'Core' }]);
  assert.equal(g.length, 2);
  assert.equal(g[0].count, 3);
});

test('Hausspeicher', () => {
  const st = (v, u) => ({ state: String(v), attributes: u ? { unit_of_measurement: u } : {} });
  const states = { 'sensor.e3dc_battery_state_of_charge': st(93, '%'), 'sensor.e3dc_battery_charge_power': st(369, 'W'), 'sensor.e3dc_battery_discharge_power': st(0, 'W'), 'sensor.e3dc_autarky': st(98, '%'), 'sensor.e3dc_emergency_power_state': st(2) };
  const s = storage({ states });
  assert.equal(s.level, 93);
  assert.equal(s.watts, 369);
  assert.equal(s.autarky, 98);
  assert.equal(s.emergency.text, 'ok');
  states['sensor.e3dc_emergency_power_state'] = st(1);
  assert.equal(storage({ states }).emergency.cls, 'w');
  assert.equal(storage({ states: {} }), null);
});

test('Datenrate', () => {
  assert.equal(fmtRate(184000, 'B/s'), '184 kB/s');
  assert.equal(fmtRate(2400000, 'B/s'), '2,4 MB/s');
  assert.equal(fmtRate(850, 'B/s'), '850 B/s');
  assert.equal(fmtRate(null), '–');
});
