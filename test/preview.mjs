// Vorschau-Bilder mit ausgedachten Beispieldaten: npm run build && node test/preview.mjs  → docs/vorschau*.png
// Alle Geräte, Namen und Werte sind erfunden.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const card = readFileSync('dist/ha-sysinfo-card.js', 'utf8');
const NOW = new Date('2026-12-18T20:14:32+01:00').getTime();
const H = 3600000;
const iso = (msAgo) => new Date(NOW - msAgo).toISOString();

const states = {};
const entities = {};
const devices = {};
let n = 0;
const ent = (id, state, attributes = {}, reg = {}, changedAgo = 2 * H) => {
  states[id] = { entity_id: id, state: String(state), attributes, last_changed: iso(changedAgo), last_updated: iso(changedAgo) };
  entities[id] = { entity_id: id, platform: 'demo', ...reg };
};
const dev = (name, platform, list, extra = {}) => {
  const id = `dev${++n}`;
  devices[id] = { id, name, ...extra };
  for (const [eid, state, attrs, reg, ago] of list) ent(eid, state, attrs || {}, { platform, device_id: id, ...(reg || {}) }, ago);
  return id;
};
const pctS = (v, name) => [v, { unit_of_measurement: '%', friendly_name: name }];

// Updates
const up = (id, title, from, to, on, platform) => ent(`update.${id}`, on ? 'on' : 'off', { title, installed_version: from, latest_version: on ? to : from, friendly_name: title }, { platform });
up('home_assistant_core_update', 'Home Assistant Core', '2026.12.2', '2026.12.3', true, 'hassio');
up('home_assistant_operating_system_update', 'Home Assistant OS', '16.3', '16.4', true, 'hassio');
up('home_assistant_supervisor_update', 'Home Assistant Supervisor', '2026.12.1', '', false, 'hassio');
up('zigbee2mqtt_update', 'Zigbee2MQTT', '2.6.1', '2.7.0', true, 'hassio');
up('ha_flights_card_update', 'ha-flights-card', '0.3.2', '0.3.3', true, 'hacs');
for (let i = 0; i < 30; i++) up(`paket_${i}`, `Paket ${i}`, '1.0', '', false, i < 10 ? 'hassio' : 'hacs');

// Server (System Monitor)
// IDs wie in einer deutschen Installation; gefunden wird über den festen Übersetzungsschlüssel
const sm = (id, tk, v, unit) => ent(`sensor.system_monitor_${id}`, v, { unit_of_measurement: unit }, { platform: 'systemmonitor', translation_key: tk });
sm('prozessornutzung', 'processor_use', 9, '%');
sm('arbeitsspeichernutzung', 'memory_use_percent', 58, '%');
// wie in einer VM: keine Prozessortemperatur, Festplatte nur als belegt/frei, mehrere Netzwerkschnittstellen
sm('massenspeicher_belegt', 'disk_use', 41.6, 'GiB');
sm('massenspeicher_frei', 'disk_free', 187.3, 'GiB');
sm('massenspeicher_belegt_mnt_data', 'disk_use', 2.1, 'GiB');
sm('massenspeicher_frei_mnt_data', 'disk_free', 0.4, 'GiB');
sm('auslagerungsspeicher_nutzung', 'swap_use_percent', 2, '%');
sm('last_1_min', 'load_1m', 0.42, '');
sm('last_5_min', 'load_5m', 0.37, '');
sm('last_15_min', 'load_15m', 0.31, '');
sm('netzwerkdurchsatz_eingehend_enp6s18', 'throughput_network_in', 1.84, 'MB/s');
sm('netzwerkdurchsatz_ausgehend_enp6s18', 'throughput_network_out', 0.62, 'MB/s');
sm('netzwerkdurchsatz_eingehend_docker0', 'throughput_network_in', 3.9, 'MB/s');
sm('netzwerkdurchsatz_ausgehend_docker0', 'throughput_network_out', 3.9, 'MB/s');
sm('netzwerkdurchsatz_eingehend_lo', 'throughput_network_in', 9.2, 'MB/s');
ent('sensor.system_monitor_last_boot', iso(12 * 24 * H + 5 * H), { device_class: 'timestamp' }, { platform: 'systemmonitor' });
ent('sensor.datenbank_groesse', 2.9, { unit_of_measurement: 'GB' }, { platform: 'sql' });

// Backup
const bk = (id, v) => ent(`sensor.backup_${id}`, v, { device_class: 'timestamp' }, { platform: 'backup' });
const lastBackup = new Date('2026-12-18T03:12:00+01:00').getTime();
bk('last_successful_automatic_backup', new Date(lastBackup).toISOString());
bk('last_attempted_automatic_backup', new Date(lastBackup - 60000).toISOString());
bk('next_scheduled_automatic_backup', new Date('2026-12-19T03:00:00+01:00').toISOString());
ent('sensor.backup_backup_manager_state', 'idle', {}, { platform: 'backup' });

// Internet
ent('binary_sensor.internet', 'on', { device_class: 'connectivity' }, { platform: 'ping' }, 9 * 24 * H);
ent('sensor.speedtest_download', 284, { unit_of_measurement: 'Mbit/s' }, { platform: 'speedtestdotnet', translation_key: 'download' });
ent('sensor.speedtest_upload', 141, { unit_of_measurement: 'Mbit/s' }, { platform: 'speedtestdotnet', translation_key: 'upload' });
ent('sensor.speedtest_ping', 14, { unit_of_measurement: 'ms' }, { platform: 'speedtestdotnet', translation_key: 'ping' });

// Add-ons (Supervisor)
for (const [name, cpu, mem] of [['Frigate', 6.2, 7.4], ['Zigbee2MQTT', 1.1, 2.2], ['Mosquitto broker', 0.2, 0.3], ['File editor', 0, 0.4]]) {
  const slug = name.toLowerCase().replace(/\W+/g, '_');
  dev(name, 'hassio', [[`sensor.${slug}_cpu_prozent`, cpu, { unit_of_measurement: '%' }, { translation_key: 'cpu_percent' }], [`sensor.${slug}_arbeitsspeicher_prozent`, mem, { unit_of_measurement: '%' }, { translation_key: 'memory_percent' }]], { entry_type: 'service' });
}

// Wall Panel (Glances auf dem Raspberry Pi)
dev('Wandpanel', 'glances', [['sensor.wandpanel_cpu_auslastung', 23, { unit_of_measurement: '%' }, { translation_key: 'cpu_usage' }], ['sensor.wandpanel_arbeitsspeicherauslastung', 41, { unit_of_measurement: '%' }, { translation_key: 'memory_usage' }], ['sensor.wandpanel_rp1_adc_0_temperatur', 39, { unit_of_measurement: '°C' }, { translation_key: 'temperature' }], ['sensor.wandpanel_cpu_thermal_0_temperatur', 52, { unit_of_measurement: '°C' }, { translation_key: 'temperature' }], ['sensor.wandpanel_datentragernutzung', 38, { unit_of_measurement: '%' }, { translation_key: 'disk_usage' }], ['sensor.wandpanel_mnt_docker_datentragernutzung', 71, { unit_of_measurement: '%' }, { translation_key: 'disk_usage' }], ['sensor.wandpanel_betriebszeit', iso(3 * 24 * H), { device_class: 'timestamp' }, { translation_key: 'uptime' }], ['sensor.wandpanel_prozessorlast', 0.62, {}, { translation_key: 'processor_load' }], ['sensor.wandpanel_swap_nutzung', 4, { unit_of_measurement: '%' }, { translation_key: 'swap_usage' }], ['sensor.wandpanel_cpu_fan_lufterdrehzahl', 2850, { unit_of_measurement: 'rpm' }, { translation_key: 'fan_speed' }], ['sensor.wandpanel_eth0_rx', 184000, { unit_of_measurement: 'B/s' }, { translation_key: 'network_rx' }], ['sensor.wandpanel_eth0_tx', 21000, { unit_of_measurement: 'B/s' }, { translation_key: 'network_tx' }], ['sensor.wandpanel_lo_rx', 900000, { unit_of_measurement: 'B/s' }, { translation_key: 'network_rx' }]]);
ent('binary_sensor.wandpanel_bildschirm', 'on', {}, { platform: 'mqtt' });

// NAS (Synology DSM): Hauptgerät, ein Volume, zwei Laufwerke
const nas = dev('NAS', 'synology_dsm', [
  ['sensor.nas_cpu_auslastung_gesamt', 7, { unit_of_measurement: '%' }, { translation_key: 'cpu_total_load' }],
  ['sensor.nas_arbeitsspeicher_belegt_real', 31, { unit_of_measurement: '%' }, { translation_key: 'memory_real_usage' }],
  ['sensor.nas_upload_durchsatz', 0.3, { unit_of_measurement: 'MB/s' }, { translation_key: 'network_up' }],
  ['sensor.nas_download_durchsatz', 2.4, { unit_of_measurement: 'MB/s' }, { translation_key: 'network_down' }],
  ['sensor.nas_temperatur', 44, { unit_of_measurement: '°C', device_class: 'temperature' }],
  ['binary_sensor.nas_sicherheitsstatus', 'off', { device_class: 'safety' }, { translation_key: 'status' }],
  ['update.nas_dsm_update', 'off', { title: 'DSM', installed_version: '7.3.1', latest_version: '7.3.1' }],
]);
dev('NAS (Volume 1)', 'synology_dsm', [
  ['sensor.nas_volume_1_status', 'normal', {}, { translation_key: 'volume_status' }],
  ['sensor.nas_volume_1_belegt', 62.4, { unit_of_measurement: '%' }, { translation_key: 'volume_percentage_used' }],
  ['sensor.nas_volume_1_durchschnittliche_temperatur', 37, { unit_of_measurement: '°C' }, { translation_key: 'volume_disk_temp_avg' }],
], { via_device_id: nas });
for (const [i, t] of [[1, 36], [2, 38]]) dev(`NAS (Drive ${i})`, 'synology_dsm', [
  [`sensor.nas_drive_${i}_status`, 'normal', {}, { translation_key: 'disk_status' }],
  [`sensor.nas_drive_${i}_smart_status`, 'normal', {}, { translation_key: 'disk_smart_status' }],
  [`sensor.nas_drive_${i}_temperatur`, t, { unit_of_measurement: '°C', device_class: 'temperature' }],
  [`binary_sensor.nas_drive_${i}_defekte_sektoren`, 'off', {}, { translation_key: 'disk_exceed_bad_sector_thr' }],
  [`binary_sensor.nas_drive_${i}_restlebensdauer`, 'off', {}, { translation_key: 'disk_below_remain_life_thr' }],
], { via_device_id: nas });
// Paket-Updates auf dem NAS: werden zu einer Zeile gebündelt
for (const [i, name] of ['Container Manager', 'Hyper Backup', 'Synology Photos', 'Active Insight'].entries()) {
  const id = `update.nas_paket_${i}`;
  states[id] = { entity_id: id, state: 'on', attributes: { title: name, installed_version: '1.0', latest_version: '1.1', friendly_name: name }, last_changed: iso(H), last_updated: iso(H) };
  entities[id] = { entity_id: id, platform: 'synology_dsm', device_id: nas };
}

// Zigbee-Koordinator (SMLIGHT)
dev('SLZB-Koordinator', 'smlight', [
  ['binary_sensor.slzb_ethernet', 'on', { device_class: 'connectivity' }, { translation_key: 'ethernet' }],
  ['binary_sensor.slzb_internet', 'on', { device_class: 'connectivity' }],
  ['sensor.slzb_core_temperatur', 47, { unit_of_measurement: '°C' }, { translation_key: 'core_temperature' }],
  ['sensor.slzb_zigbee_temperatur', 41, { unit_of_measurement: '°C' }, { translation_key: 'zigbee_temperature' }],
  ['sensor.slzb_verbindungsmodus', 'eth', {}, { translation_key: 'device_mode' }],
  ['update.slzb_core_firmware', 'off', {}],
]);

// Zigbee über Zigbee2MQTT, Matter, Batterien, Ausfälle
const bridge = dev('Zigbee2MQTT Bridge', 'mqtt', [['binary_sensor.zigbee2mqtt_bridge_connection_state', 'on']]);
const bat = (name, platform, level, type, extra = [], ago) =>
  dev(name, platform, [[`sensor.${name.toLowerCase().replace(/\W+/g, '_')}_batterie`, level, { device_class: 'battery', unit_of_measurement: '%', battery_type: type }, { entity_category: 'diagnostic' }], ...extra], platform === 'mqtt' ? { via_device_id: bridge } : {});
bat('Rauchmelder Flur', 'mqtt', 6, 'CR123A', [['binary_sensor.rauchmelder_flur_rauch', 'off']]);
bat('Fensterkontakt Bad', 'mqtt', 14, 'CR2032', [['binary_sensor.fensterkontakt_bad', 'off']]);
bat('Thermostat Kinderzimmer', 'mqtt', 18, '2× AA', [['climate.thermostat_kinderzimmer', 'heat']]);
bat('Bewegungsmelder Keller', 'mqtt', 31, 'CR2450', [['binary_sensor.bewegung_keller', 'off']]);
bat('Bewegungsmelder Garten', 'mqtt', 40, 'CR2450', [['binary_sensor.bewegung_garten', 'unavailable', {}, {}, 2 * 24 * H + 3 * H]], 0);
states['sensor.bewegungsmelder_garten_batterie'].state = 'unavailable';
states['sensor.bewegungsmelder_garten_batterie'].last_changed = iso(2 * 24 * H + 3 * H);
for (let i = 0; i < 26; i++) bat(`Sensor ${i + 1}`, 'mqtt', 45 + ((i * 7) % 55), 'CR2032', [[`binary_sensor.sensor_${i + 1}`, 'off']]);
for (let i = 0; i < 9; i++) dev(`Matter-Steckdose ${i + 1}`, 'matter', [[`switch.matter_${i + 1}`, 'on']]);
dev('Kamera Garage', 'reolink', [['camera.garage', 'unavailable', {}, {}, 14 * 60000], ['binary_sensor.garage_bewegung', 'unavailable', {}, {}, 14 * 60000]]);
for (let i = 0; i < 90; i++) dev(`Gerät ${i + 1}`, 'demo', [[`light.geraet_${i + 1}`, 'off']]);

// Hausspeicher (Werte erfunden)
ent('sensor.e3dc_battery_state_of_charge', 68, { device_class: 'battery', unit_of_measurement: '%', friendly_name: 'E3DC Battery State of Charge' }, { platform: 'e3dc' });
ent('sensor.e3dc_battery_charge_power', 1240, { unit_of_measurement: 'W' }, { platform: 'e3dc' });
ent('sensor.e3dc_battery_discharge_power', 0, { unit_of_measurement: 'W' }, { platform: 'e3dc' });
ent('sensor.e3dc_autarky', 87, { unit_of_measurement: '%' }, { platform: 'e3dc' });
ent('sensor.e3dc_emergency_power_state', 2, {}, { platform: 'e3dc' });
ent('sensor.steckdose_werkstatt_linkquality', 18, { unit_of_measurement: 'lqi', friendly_name: 'Steckdose Werkstatt Linkquality' }, { platform: 'mqtt' });
for (let i = 0; i < 42; i++) ent(`automation.regel_${i}`, i < 39 ? 'on' : 'off', { friendly_name: `Regel ${i}`, last_triggered: iso((i + 1) * 47 * 60000) }, { platform: 'automation' });
states['automation.regel_0'].attributes.friendly_name = 'Licht Flur bei Bewegung';
const ENTRIES = [
  ...['zha', 'mqtt', 'matter', 'backup', 'systemmonitor', 'glances', 'ping', 'speedtestdotnet', 'hue', 'sonos', 'reolink', 'met', 'mobile_app', 'icloud', 'synology_dsm', 'smlight'].map((d, i) => ({ entry_id: `e${i}`, domain: d, title: d, state: 'loaded' })),
  { entry_id: 'x1', domain: 'wetterdienst', title: 'Wetterdienst', state: 'setup_retry', reason: 'Server antwortet nicht' },
];
const ISSUES = [{ domain: 'homeassistant', issue_domain: 'wetterdienst', issue_id: 'deprecated', translation_key: 'deprecated_integration', translation_placeholders: { name: 'Wetterdienst' }, severity: 'warning', ignored: false, breaks_in_ha_version: '2027.2.0' }];
const TR = { 'component.homeassistant.issues.deprecated_integration.title': 'Integration „{name}“ ist veraltet' };

// Verlauf: Kurven der letzten 24 Stunden und ein Internet-Abbruch am Sonntag
const curve = (base, amp, spikes = {}) => Array.from({ length: 97 }, (_, i) => ({ s: String(Math.round((base + Math.sin(i / 6) * amp + (spikes[i] || 0)) * 10) / 10), lu: (NOW - 24 * H + i * 15 * 60000) / 1000 }));
const HIST = {
  'sensor.system_monitor_prozessornutzung': curve(8, 2, { 30: 6, 60: 12, 61: 9 }),
  'sensor.system_monitor_arbeitsspeichernutzung': curve(56, 1.2),
  'sensor.system_monitor_last_5_min': curve(0.35, 0.08, { 60: 0.5, 61: 0.3 }),
  'sensor.wandpanel_cpu_thermal_0_temperatur': curve(50, 3, { 56: 6, 57: 9, 58: 7 }),
  'sensor.wandpanel_cpu_auslastung': curve(20, 5, { 57: 25 }),
  'sensor.wandpanel_arbeitsspeicherauslastung': curve(40, 1.5),
  'binary_sensor.internet': [
    { s: 'on', lu: (NOW - 7 * 24 * H) / 1000 },
    { s: 'off', lu: new Date('2026-12-13T09:15:00+01:00').getTime() / 1000 },
    { s: 'on', lu: new Date('2026-12-13T09:19:00+01:00').getTime() / 1000 },
  ],
};

const shots = process.env.SHOTS ? JSON.parse(process.env.SHOTS) : [['docs/vorschau.png', false], ['docs/vorschau-dunkel.png', true]];
const browser = await chromium.launch();
for (const [file, dark] of shots) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1024 }, deviceScaleFactor: Number(process.env.DSF || 1), timezoneId: 'Europe/Berlin', locale: 'de-DE' });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(NOW);
  page.on('pageerror', (e) => console.log('Seitenfehler:', e.message));
  page.on('console', (m) => m.type() === 'error' && console.log('Konsole:', m.text()));
  await page.setContent(`<html><head><meta charset="utf-8"></head><body style="margin:0"><div id="w" style="width:1280px;height:1024px"></div>
    <script>${card}</script><script>
    const HIST = ${JSON.stringify(HIST)};
    const TR = ${JSON.stringify(TR)};
    const el = document.createElement('ha-sysinfo-card');
    el.setConfig(${JSON.stringify({ theme: dark ? 'dark' : 'light', height: '1024px', server_name: 'Mini-PC', system: { database: 'sensor.datenbank_groesse' }, internet: { plan_down: 300, plan_up: 150, name: 'Glasfaser 300' }, panel: { screen: 'binary_sensor.wandpanel_bildschirm' } })});
    document.getElementById('w').appendChild(el);
    el.hass = {
      states: ${JSON.stringify(states)},
      entities: ${JSON.stringify(entities)},
      devices: ${JSON.stringify(devices)},
      themes: { darkMode: ${dark} },
      config: { version: '2026.12.2' },
      localize: (k, ph) => (TR[k] || '').replace(/\\{(\\w+)\\}/g, (m, x) => (ph && ph[x]) || m),
      loadBackendTranslation: async () => {},
      callWS: async (msg) => {
        if (msg.type === 'config_entries/get') return ${JSON.stringify(ENTRIES)};
        if (msg.type === 'repairs/list_issues') return { issues: ${JSON.stringify(ISSUES)} };
        if (msg.type === 'history/history_during_period') return Object.fromEntries(msg.entity_ids.filter((id) => HIST[id]).map((id) => [id, HIST[id]]));
        throw new Error('unbekannt ' + msg.type);
      },
    };
    </script></body></html>`);
  await page.waitForTimeout(2600);
  await page.screenshot({ path: file });
  await ctx.close();
  console.log(file);
}
await browser.close();
