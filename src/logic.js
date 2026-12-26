// Reine Rechenfunktionen ohne DOM: was aus den Zuständen von Home Assistant herausgelesen wird.

export const BAD_STATES = ['unavailable', 'unknown'];
const DAY = 86400000;

export const num = (st) => {
  if (!st || BAD_STATES.includes(st.state)) return null;
  const v = Number(st.state);
  return Number.isFinite(v) ? v : null;
};

export const ts = (v) => {
  if (v === null || v === undefined || v === '' || BAD_STATES.includes(v)) return null;
  const t = new Date(v).getTime();
  return Number.isFinite(t) ? t : null;
};

/** Gerätename (vom Nutzer vergeben, sonst vom Hersteller), sonst Anzeigename der Entität. */
export function deviceName(hass, entityId) {
  const reg = hass.entities && hass.entities[entityId];
  const dev = reg && reg.device_id && hass.devices && hass.devices[reg.device_id];
  if (dev) return dev.name_by_user || dev.name || entityId;
  const st = hass.states[entityId];
  return (st && st.attributes && st.attributes.friendly_name) || entityId;
}

export const platformOf = (hass, id) => (hass.entities && hass.entities[id] && hass.entities[id].platform) || '';

/** Erste Entität einer Integration, deren ID zum Muster passt. Ohne Entitäten-Registry zählt nur die ID. */
export function findEntity(hass, platform, re) {
  const ids = Object.keys(hass.states);
  return ids.find((id) => re.test(id) && (!hass.entities || !platform || platformOf(hass, id) === platform)) || null;
}

/**
 * Entität über ihren festen Übersetzungsschlüssel finden (translation_key aus der Registry). Der hängt nicht von
 * der Sprache ab; die Entitäts-ID dagegen schon (deutsche Installation: „…_cpu_auslastung“ statt „…_cpu_usage“).
 * Ohne Registry, oder wenn nichts passt, nach dem Muster in der ID suchen.
 */
export function findSensor(hass, platform, keys, re, prefer) {
  if (hass.entities) {
    const hits = Object.entries(hass.entities)
      .filter(([id, r]) => r.platform === platform && keys.includes(r.translation_key) && hass.states[id])
      .map(([id]) => id);
    if (prefer) hits.sort((a, b) => prefer.test(b) - prefer.test(a));
    if (hits.length) return hits[0];
  }
  return re ? findEntity(hass, platform, re) : null;
}

/** Einfache Platzhalter * in Ausschlusslisten. */
export function matcher(list) {
  const res = (list || []).map((p) => new RegExp(`^${String(p).replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`, 'i'));
  return (s) => res.some((r) => r.test(s));
}

const SRC = {
  hassio: 'Add-on', hacs: 'HACS', zha: 'Zigbee', mqtt: 'MQTT', matter: 'Matter', esphome: 'ESPHome', shelly: 'Shelly', smlight: 'SLZB', glances: 'Glances',
  icloud: 'iCloud', mobile_app: 'App', synology_dsm: 'Synology', dlna_dmr: 'DLNA', home_connect: 'Home Connect', zwave_js: 'Z-Wave', homekit_controller: 'HomeKit',
  fritz: 'FRITZ!Box', unifi: 'UniFi', tplink: 'TP-Link', hue: 'Hue', sonos: 'Sonos', cast: 'Chromecast', apple_tv: 'Apple TV', samsungtv: 'Samsung TV', webostv: 'LG TV',
};
/** Integrationsname lesbar: bekannte Namen, sonst „home_connect“ → „Home Connect“. */
export const sourceLabel = (platform) => SRC[platform] || (platform ? platform.split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') : '');

/** Integrationen, die gerade nicht laufen (aus config_entries/get). */
const ENTRY_BAD = { setup_error: 'Fehler beim Start', setup_retry: 'versucht es erneut', migration_error: 'Fehler beim Umstellen', failed_unload: 'hängt' };
export function brokenIntegrations(entries) {
  return (entries || [])
    .filter((e) => !e.disabled_by && ENTRY_BAD[e.state])
    .map((e) => ({ id: e.entry_id, domain: e.domain, title: e.title || sourceLabel(e.domain), sub: [sourceLabel(e.domain), ENTRY_BAD[e.state], e.reason].filter(Boolean).join(' · '), retry: e.state === 'setup_retry' }));
}

/** Funkqualität: Zigbee2MQTT-„linkquality“ (0–255) bzw. ZHA-„lqi“; schwach unter der Grenze. */
export function weakSignals(hass, limit = 40, exclude = () => false) {
  const out = [];
  for (const [id, st] of Object.entries(hass.states)) {
    if (!/^sensor\..+_(linkquality|lqi)$/.test(id) || exclude(id)) continue;
    const v = num(st);
    if (v === null || v >= limit) continue;
    out.push({ id, name: deviceName(hass, id).replace(/\s*(Linkquality|LQI)$/i, ''), lqi: v });
  }
  return out.sort((a, b) => a.lqi - b.lqi);
}

// ---------- Updates ----------

export function updates(hass, exclude = () => false) {
  const ids = Object.keys(hass.states).filter((id) => id.startsWith('update.') && !exclude(id));
  const pending = [];
  let current = 0;
  for (const id of ids) {
    const st = hass.states[id];
    if (st.state === 'on') {
      const a = st.attributes || {};
      const p = platformOf(hass, id);
      let src = sourceLabel(p);
      if (p === 'hassio') src = /core|operating_system|supervisor/.test(id) ? 'System' : 'Add-on';
      pending.push({ id, title: a.title || a.friendly_name || id, from: a.installed_version || '', to: a.latest_version || '', src, inProgress: !!a.in_progress, skipped: a.skipped_version === a.latest_version });
    } else if (st.state === 'off') current++;
  }
  // Home Assistant selbst zuerst, dann System, dann der Rest nach Namen
  const rank = (u) => (/home_assistant_core/.test(u.id) ? 0 : /operating_system|supervisor/.test(u.id) ? 1 : 2);
  pending.sort((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title, 'de'));
  return { pending, current, total: pending.length + current };
}

// ---------- Reparaturen ----------

export function repairs(issues, localize) {
  return (issues || [])
    .filter((i) => !i.ignored && !i.dismissed_version)
    .map((i) => {
      const dom = i.issue_domain || i.domain;
      const ph = i.translation_placeholders || {};
      let title = localize ? localize(`component.${i.domain}.issues.${i.translation_key}.title`, ph) : '';
      if (!title) title = `${dom}: ${String(i.translation_key || i.issue_id || '').replace(/_/g, ' ')}`;
      const sub = [sourceLabel(dom), i.breaks_in_ha_version ? `geht ab ${i.breaks_in_ha_version} kaputt` : ''].filter(Boolean).join(' · ');
      return { id: `${i.domain}.${i.issue_id}`, title, sub, severity: i.severity || 'warning' };
    })
    .sort((a, b) => (b.severity === 'error' || b.severity === 'critical') - (a.severity === 'error' || a.severity === 'critical'));
}

// ---------- Batterien ----------

export function batteries(hass, exclude = () => false) {
  const out = [];
  const seen = new Set();
  for (const [id, st] of Object.entries(hass.states)) {
    const a = st.attributes || {};
    if (a.device_class !== 'battery' || exclude(id)) continue;
    // Hausspeicher (Ladezustand eines Batteriespeichers) ist keine Gerätebatterie
    if (/state.of.charge|ladezustand|_soc$|speicher/i.test(`${id} ${a.friendly_name || ''}`)) continue;
    const reg = hass.entities && hass.entities[id];
    if (reg && reg.hidden) continue;
    const key = (reg && reg.device_id) || id;
    if (seen.has(key)) continue;
    let level = null;
    if (id.startsWith('sensor.') && a.unit_of_measurement === '%') level = num(st);
    else if (id.startsWith('binary_sensor.') && (st.state === 'on' || st.state === 'off')) level = st.state === 'on' ? 5 : null;
    if (level === null) continue;
    seen.add(key);
    const name = deviceName(hass, id).replace(/\s*(Batterie|Battery)( level)?$/i, '');
    out.push({ id, name, level: Math.round(level), type: a.battery_type || a.type || '', low: id.startsWith('binary_sensor.') });
  }
  return out.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'de'));
}

// ---------- Geräte, die sich nicht melden ----------

/** Zigbee2MQTT-Geräte hängen an der „Zigbee2MQTT Bridge“: dann „Zigbee“ statt „MQTT“ anzeigen. */
export function deviceSource(hass, devId, platform) {
  const dev = hass.devices && hass.devices[devId];
  const via = dev && dev.via_device_id && hass.devices[dev.via_device_id];
  if (platform === 'mqtt' && via && /zigbee2mqtt/i.test(via.name || '')) return 'Zigbee';
  return sourceLabel(platform);
}

/** Ein Gerät gilt als nicht erreichbar, wenn alle seine sichtbaren Entitäten „nicht verfügbar“ sind. */
export function offline(hass, exclude = () => false, ignore = []) {
  if (!hass.entities || !hass.devices) {
    const ids = Object.keys(hass.states).filter((id) => hass.states[id].state === 'unavailable' && !exclude(id));
    return { devices: ids.map((id) => ({ id, name: deviceName(hass, id), src: '', since: ts(hass.states[id].last_changed) })), total: Object.keys(hass.states).length, entities: true };
  }
  const byDev = new Map();
  for (const [id, reg] of Object.entries(hass.entities)) {
    if (!reg.device_id || reg.hidden || reg.entity_category || !hass.states[id]) continue;
    if (!byDev.has(reg.device_id)) byDev.set(reg.device_id, []);
    byDev.get(reg.device_id).push(id);
  }
  const devices = [];
  let total = 0;
  for (const [devId, ids] of byDev) {
    const dev = hass.devices[devId];
    if (!dev || dev.entry_type === 'service' || dev.disabled_by) continue;
    total++;
    const name = dev.name_by_user || dev.name || ids[0];
    if (exclude(name) || ids.some((id) => exclude(id))) continue;
    if (ignore.includes(platformOf(hass, ids[0]))) continue;
    if (!ids.every((id) => hass.states[id].state === 'unavailable')) continue;
    const since = Math.max(...ids.map((id) => ts(hass.states[id].last_changed) || 0)) || null;
    devices.push({ id: devId, name, src: deviceSource(hass, devId, platformOf(hass, ids[0])), since, model: dev.model || '' });
  }
  devices.sort((a, b) => (a.since || 0) - (b.since || 0));
  return { devices, total };
}

/** Geräte je Funknetz zählen (Zigbee über ZHA oder Zigbee2MQTT, Matter, Z-Wave). */
export function radios(hass) {
  if (!hass.entities || !hass.devices) return [];
  const sets = { Zigbee: new Set(), Matter: new Set(), 'Z-Wave': new Set() };
  const z2mBridges = new Set(Object.entries(hass.devices).filter(([, d]) => /zigbee2mqtt bridge/i.test(d.name || '')).map(([id]) => id));
  for (const reg of Object.values(hass.entities)) {
    if (!reg.device_id) continue;
    const dev = hass.devices[reg.device_id];
    if (reg.platform === 'zha') sets.Zigbee.add(reg.device_id);
    else if (reg.platform === 'mqtt' && dev && z2mBridges.has(dev.via_device_id)) sets.Zigbee.add(reg.device_id);
    else if (reg.platform === 'matter') sets.Matter.add(reg.device_id);
    else if (reg.platform === 'zwave_js') sets['Z-Wave'].add(reg.device_id);
  }
  return Object.entries(sets).filter(([, s]) => s.size).map(([name, s]) => ({ name, devices: [...s] }));
}

// ---------- Add-ons ----------

export function addons(hass) {
  const list = new Map();
  for (const id of Object.keys(hass.states)) {
    let kind = null;
    const reg = hass.entities && hass.entities[id];
    if (reg) {
      if (reg.platform !== 'hassio') continue;
      kind = reg.translation_key === 'cpu_percent' ? 'cpu' : reg.translation_key === 'memory_percent' ? 'memory' : null;
    }
    if (!kind) {
      const m = /^sensor\..+_(cpu|memory)_percent$/.exec(id);
      if (!m || (hass.entities && !reg)) continue;
      kind = m[1];
    }
    const name = deviceName(hass, id);
    if (/^(home assistant (core|supervisor|host|operating system)|supervisor)$/i.test(name)) continue;
    const e = list.get(name) || { name };
    e[kind] = num(hass.states[id]);
    list.set(name, e);
  }
  return [...list.values()].filter((a) => a.cpu !== null && a.cpu !== undefined).sort((a, b) => (b.cpu || 0) - (a.cpu || 0) || (b.memory || 0) - (a.memory || 0));
}

// ---------- Verlauf ----------

/** Aus einem Verlauf (minimal, komprimiert: {s, lu}) die Zeiten herauslesen, in denen der Zustand nicht `onState` war. */
export function outages(hist, onState = 'on', now = Date.now()) {
  const pts = (hist || []).map((p) => ({ s: p.s !== undefined ? p.s : p.state, t: p.lu !== undefined ? p.lu * 1000 : ts(p.last_changed || p.last_updated) })).filter((p) => p.t);
  const out = [];
  let start = null;
  for (const p of pts) {
    if (p.s === onState) {
      if (start !== null) out.push({ from: start, to: p.t });
      start = null;
    } else if (p.s === 'off' && start === null) start = p.t;
  }
  if (start !== null) out.push({ from: start, to: null });
  return out.map((o) => ({ ...o, ms: (o.to || now) - o.from }));
}

/** Verlauf auf n Punkte verdichten (Mittelwert je Abschnitt), für kleine Kurven. */
export function series(hist, start, end, n = 48) {
  const pts = (hist || []).map((p) => ({ v: Number(p.s !== undefined ? p.s : p.state), t: p.lu !== undefined ? p.lu * 1000 : ts(p.last_changed) })).filter((p) => Number.isFinite(p.v) && p.t);
  if (!pts.length) return [];
  const step = (end - start) / n;
  const out = [];
  let j = 0;
  let last = pts[0].v;
  for (let i = 0; i < n; i++) {
    const to = start + step * (i + 1);
    let sum = 0;
    let c = 0;
    while (j < pts.length && pts[j].t <= to) {
      sum += pts[j].v;
      c++;
      last = pts[j].v;
      j++;
    }
    out.push(c ? sum / c : last);
  }
  return out;
}

// ---------- Zusammenfassung für den Kopf ----------

export function summary(d) {
  const bad = [];
  const warn = [];
  // Ab 80 °C drosselt der Raspberry Pi; steht vorn, weil die Kopfzeile abgeschnitten wird
  if (d.panel && d.panel.temp >= 80) bad.push(`${d.panel.name} ${Math.round(d.panel.temp)} °C heiß`);
  if (d.internet && d.internet.online === false) bad.push('Internet weg');
  for (const b of d.batteries.filter((x) => x.level < d.batteryCritical)) bad.push(`${b.name} fast leer`);
  if (d.backup && d.backup.stale) bad.push(d.backup.last ? 'Backup zu alt' : 'kein Backup');
  if (d.backup && d.backup.failed) bad.push('Backup fehlgeschlagen');
  if (d.offline.length === 1) bad.push(`${d.offline[0].name} offline`);
  else if (d.offline.length > 1) bad.push(`${d.offline.length} Geräte offline`);
  if (d.panel && d.panel.online === false) bad.push('Wall Panel meldet sich nicht');
  for (const r of d.repairs.filter((x) => x.severity === 'error' || x.severity === 'critical')) bad.push(r.title);
  for (const b of d.batteries.filter((x) => x.level >= d.batteryCritical && x.level < d.batteryLow)) warn.push(`${b.name} ${b.level} %`);
  const upd = d.updates.filter((u) => !u.skipped);
  if (upd.length) warn.push(upd.length === 1 ? `Update für ${upd[0].title}` : `${upd.length} Updates bereit`);
  const rw = d.repairs.filter((x) => x.severity !== 'error' && x.severity !== 'critical');
  if (rw.length) warn.push(rw.length === 1 ? '1 Reparatur' : `${rw.length} Reparaturen`);
  for (const w of d.warnings || []) warn.push(w);
  const items = [...bad, ...warn];
  const n = items.length;
  const level = bad.length ? 'bad' : warn.length ? 'warn' : 'good';
  const title = n === 0 ? 'Alles in Ordnung' : n === 1 ? '1 Sache braucht dich' : `${n} Dinge brauchen dich`;
  return { level, title, items };
}

// ---------- Formatierung ----------

export const fmtNum = (v, d = 0) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? '–' : Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }));
export const clock = (t) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

/** „heute 03:12“, „gestern 22:40“, „Mo 22:40“, „12.11.“ */
export function when(t, now = Date.now()) {
  if (!t) return '–';
  const d = new Date(t);
  const n = new Date(now);
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(n) - day(d)) / DAY);
  if (diff === 0) return `heute ${clock(t)}`;
  if (diff === -1) return `morgen ${clock(t)}`;
  if (diff === 1) return `gestern ${clock(t)}`;
  if (diff > 1 && diff < 7) return `${d.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '')} ${clock(t)}`;
  return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
}

/** Dauer kurz: „14 Min.“, „3 Std.“, „2 Tagen“ (für „seit …“ / „vor …“). */
export function dur(ms, dativ = true) {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return '–';
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 1) return 'gerade eben';
  if (m < 60) return `${m} Min.`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} Std.`;
  const d = Math.round(h / 24);
  return `${d} ${dativ ? 'Tagen' : 'Tage'}`;
}

export const pct = (v) => (v === null || v === undefined ? null : Math.max(0, Math.min(100, v)));

// ---------- Registry-Helfer ----------

/** Alle Entitäten einer Integration (aus der Registry) mit Gerät und Übersetzungsschlüssel. */
export function platformEntities(hass, platform) {
  if (!hass.entities) return [];
  return Object.entries(hass.entities)
    .filter(([id, r]) => r.platform === platform && hass.states[id])
    .map(([id, r]) => ({ id, tk: r.translation_key || '', dev: r.device_id || '', st: hass.states[id] }));
}

const devName = (hass, id) => (hass.devices && hass.devices[id] && (hass.devices[id].name_by_user || hass.devices[id].name)) || '';

// ---------- NAS (Synology DSM) ----------

/** Synology-NAS: Volumes, Laufwerke, Temperatur, Last, Netz, Sicherheit. Ein NAS reicht (das erste gefundene). */
export function synology(hass) {
  const ents = platformEntities(hass, 'synology_dsm');
  if (!ents.length) return null;
  const main = ents.find((e) => e.tk === 'cpu_total_load') || ents.find((e) => e.tk === 'memory_real_usage');
  if (!main) return null;
  const mainName = devName(hass, main.dev) || 'NAS';
  const onMain = (tk) => ents.find((e) => e.dev === main.dev && e.tk === tk);
  const v = (e) => (e ? num(e.st) : null);
  const short = (dev) => {
    const n = devName(hass, dev).replace(mainName, '').replace(/[()]/g, '').trim();
    return n.replace(/^Drive/i, 'Laufwerk').replace(/^Volume/i, 'Volume') || n;
  };
  const byDev = new Map();
  for (const e of ents) {
    if (!byDev.has(e.dev)) byDev.set(e.dev, []);
    byDev.get(e.dev).push(e);
  }
  const volumes = [];
  const drives = [];
  for (const [dev, list] of byDev) {
    const get = (tk) => list.find((e) => e.tk === tk);
    if (get('volume_status') || get('volume_percentage_used')) {
      volumes.push({ name: short(dev), pct: v(get('volume_percentage_used')), status: (get('volume_status') || {}).st ? get('volume_status').st.state : null, temp: v(get('volume_disk_temp_avg')), id: (get('volume_percentage_used') || get('volume_status')).id });
    }
    if (get('disk_status') || get('disk_smart_status')) {
      const temp = list.find((e) => !e.tk && e.id.startsWith('sensor.') && (e.st.attributes || {}).device_class === 'temperature');
      const bad = get('disk_exceed_bad_sector_thr');
      const life = get('disk_below_remain_life_thr');
      drives.push({ name: short(dev), status: get('disk_status') ? get('disk_status').st.state : null, smart: get('disk_smart_status') ? get('disk_smart_status').st.state : null, temp: v(temp), badSectors: !!(bad && bad.st.state === 'on'), lowLife: !!(life && life.st.state === 'on'), id: (get('disk_status') || get('disk_smart_status')).id });
    }
  }
  const sec = ents.find((e) => e.dev === main.dev && e.tk === 'status' && e.id.startsWith('binary_sensor.'));
  const temp = ents.find((e) => e.dev === main.dev && !e.tk && e.id.startsWith('sensor.') && (e.st.attributes || {}).device_class === 'temperature');
  const upd = ents.find((e) => e.id.startsWith('update.') && /dsm/.test(e.id));
  const sortN = (a, b) => a.name.localeCompare(b.name, 'de', { numeric: true });
  return {
    name: mainName,
    cpu: v(onMain('cpu_total_load')),
    memory: v(onMain('memory_real_usage')),
    up: v(onMain('network_up')),
    down: v(onMain('network_down')),
    netUnit: (onMain('network_up') && onMain('network_up').st.attributes.unit_of_measurement) || '',
    temp: v(temp),
    tempId: temp ? temp.id : null,
    insecure: !!(sec && sec.st.state === 'on'),
    dsmUpdate: !!(upd && upd.st.state === 'on'),
    volumes: volumes.sort(sortN),
    drives: drives.sort(sortN),
    online: main.st.state !== 'unavailable',
  };
}

/** Normal-Zustände von Synology (englische Rohwerte der Integration). */
export const nasOk = (s) => !s || /^(normal|initialized|not_initialized|background|unknown)$/i.test(s);

// ---------- Zigbee-Koordinator (SMLIGHT SLZB) ----------

export function coordinator(hass) {
  const ents = platformEntities(hass, 'smlight');
  if (!ents.length) return null;
  const get = (tk) => ents.find((e) => e.tk === tk);
  const eth = get('ethernet');
  const inet = ents.find((e) => e.id.startsWith('binary_sensor.') && /internet/.test(e.id));
  const temps = ents.filter((e) => e.tk === 'zigbee_temperature').map((e) => num(e.st)).filter((x) => x !== null);
  const fw = ents.filter((e) => e.id.startsWith('update.') && e.st.state === 'on').length;
  const any = ents.find((e) => e.st.state !== 'unavailable');
  return {
    name: devName(hass, ents[0].dev) || 'Koordinator',
    online: !!any && (!eth || eth.st.state === 'on'),
    ethernet: eth ? eth.st.state === 'on' : null,
    internet: inet ? inet.st.state === 'on' : null,
    core: get('core_temperature') ? num(get('core_temperature').st) : null,
    zigbee: temps.length ? Math.max(...temps) : null,
    mode: get('device_mode') ? get('device_mode').st.state : '',
    fwUpdates: fw,
    id: (eth || ents[0]).id,
  };
}

// ---------- System Monitor: Festplatte, Netz, Last ----------

const VIRTUAL_NIC = /_(lo|docker\d*|hassio|tailscale\d*|veth\w*|br-\w+|virbr\d*|wg\d*)$/;

/** Belegung der Hauptpartition in %: direkt, sonst aus belegt/frei gerechnet. */
export function diskPercent(hass) {
  const ents = platformEntities(hass, 'systemmonitor');
  const shortest = (tk) => ents.filter((e) => e.tk === tk).sort((a, b) => a.id.length - b.id.length)[0];
  const p = shortest('disk_use_percent');
  if (p && num(p.st) !== null) return { pct: num(p.st), id: p.id };
  const used = shortest('disk_use');
  const free = shortest('disk_free');
  const u = used ? num(used.st) : null;
  const f = free ? num(free.st) : null;
  if (u === null || f === null || u + f <= 0) return null;
  return { pct: (u / (u + f)) * 100, id: used.id, used: u, total: u + f, unit: used.st.attributes.unit_of_measurement || 'GiB' };
}

/** Netzwerk-Durchsatz der echten Schnittstelle (nicht lo, docker, hassio, tailscale …). */
export function network(hass) {
  const ents = platformEntities(hass, 'systemmonitor');
  const pick = (tk) => ents.filter((e) => e.tk === tk && !VIRTUAL_NIC.test(e.id)).sort((a, b) => (num(b.st) || 0) - (num(a.st) || 0))[0];
  const i = pick('throughput_network_in');
  const o = pick('throughput_network_out');
  if (!i && !o) return null;
  return { in: i ? num(i.st) : null, out: o ? num(o.st) : null, unit: ((i || o).st.attributes || {}).unit_of_measurement || '', inId: i && i.id, outId: o && o.id };
}

export function load(hass) {
  const ents = platformEntities(hass, 'systemmonitor');
  const g = (tk) => {
    const e = ents.find((x) => x.tk === tk);
    return e ? num(e.st) : null;
  };
  const l = [g('load_1m'), g('load_5m'), g('load_15m')];
  return l.some((x) => x !== null) ? l : null;
}

// ---------- Updates bündeln ----------

/** Viele Updates desselben Geräts (z. B. Synology-Pakete) zu einer Zeile zusammenfassen. */
export function groupUpdates(hass, pending, min = 3) {
  const devOf = (id) => (hass.entities && hass.entities[id] && hass.entities[id].device_id) || '';
  const counts = new Map();
  for (const u of pending) {
    const d = devOf(u.id);
    if (d) counts.set(d, (counts.get(d) || 0) + 1);
  }
  const out = [];
  const done = new Set();
  for (const u of pending) {
    const d = devOf(u.id);
    if (d && counts.get(d) >= min) {
      if (done.has(d)) continue;
      done.add(d);
      const items = pending.filter((x) => devOf(x.id) === d);
      out.push({ group: true, id: d, title: devName(hass, d) || u.src, count: items.length, names: items.map((x) => x.title), src: u.src });
    } else out.push(u);
  }
  return out;
}

// ---------- Hausspeicher (z. B. E3DC) ----------

/** E3DC-Notstromzustand: 0 nicht unterstützt, 1 aktiv, 2 bereit/inaktiv, 3 nicht verfügbar, 4 Schalter falsch. */
const EP = { 0: null, 1: ['aktiv', 'w'], 2: ['ok', ''], 3: ['nicht verfügbar', 'w'], 4: ['Schalter falsch', 'b'] };

/** Hausspeicher: Ladestand, Laden/Entladen, Autarkie, Notstrom. Sucht den Ladestand-Sensor und daneben die Geschwister mit gleichem Präfix. */
export function storage(hass, cfg = {}) {
  const S = hass.states;
  const re = /^sensor\.(.*?)(battery_)?(state_of_charge|ladezustand|soc)$/;
  const socId =
    cfg.soc ||
    Object.keys(S)
      .filter((id) => re.test(id) && (S[id].attributes || {}).unit_of_measurement === '%')
      .sort((a, b) => (/e3dc/.test(b) ? 1 : 0) - (/e3dc/.test(a) ? 1 : 0))[0];
  if (!socId || !S[socId]) return null;
  const pre = socId.replace(re, 'sensor.$1');
  const pick = (key, ...suf) => {
    if (cfg[key] !== undefined) return cfg[key] && S[cfg[key]] ? cfg[key] : null;
    return suf.map((x) => pre + x).find((id) => S[id]) || null;
  };
  const ids = {
    soc: socId,
    charge: pick('charge', 'battery_charge_power', 'battery_charging_power'),
    discharge: pick('discharge', 'battery_discharge_power', 'battery_discharging_power'),
    power: pick('power', 'battery_power'),
    autarky: pick('autarky', 'autarky', 'autarkie'),
    emergency: pick('emergency', 'emergency_power_state'),
  };
  const v = (id) => (id ? num(S[id]) : null);
  let w = null;
  if (ids.charge || ids.discharge) {
    const c = v(ids.charge) || 0;
    const d = v(ids.discharge) || 0;
    w = c > 0 ? c : d > 0 ? -d : 0;
  } else if (ids.power) w = v(ids.power);
  const ep = ids.emergency ? EP[Math.round(v(ids.emergency))] : null;
  return {
    id: socId,
    level: v(socId),
    online: S[socId].state !== 'unavailable',
    watts: w,
    autarky: v(ids.autarky),
    emergency: ep ? { text: ep[0], cls: ep[1] } : null,
  };
}

// ---------- Glances: Netz der echten Schnittstelle ----------

const VIRT_G = /_(lo|docker\d*|veth\w*|br_\w+|virbr\d*)_/;

/** Empfangen/Senden des Panel-Rechners (Glances), ohne lo/docker. Gibt die IDs der aktivsten Schnittstelle zurück. */
export function glancesNet(hass) {
  const ents = platformEntities(hass, 'glances');
  const pick = (tk) => ents.filter((e) => e.tk === tk && !VIRT_G.test(e.id)).sort((a, b) => (num(b.st) || 0) - (num(a.st) || 0))[0];
  const rx = pick('network_rx');
  const tx = pick('network_tx');
  return rx || tx ? { rx: rx && rx.id, tx: tx && tx.id } : null;
}

/** Datenrate lesbar: Wert und Einheit wie in HA, B/s wird zu kB/s bzw. MB/s. */
export function fmtRate(v, unit = '') {
  if (v === null || v === undefined) return '–';
  let x = Number(v);
  let u = unit || 'B/s';
  const steps = { 'B/s': ['kB/s', 'MB/s'], 'kB/s': ['MB/s'], 'KiB/s': ['MiB/s'] };
  for (const next of steps[u] || []) {
    if (x < 1000) break;
    x /= 1000;
    u = next;
  }
  return `${fmtNum(x, x < 10 ? 1 : 0)} ${u}`;
}
