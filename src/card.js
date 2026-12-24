import {
  num,
  ts,
  deviceName,
  findEntity,
  findSensor,
  brokenIntegrations,
  weakSignals,
  sourceLabel,
  matcher,
  updates,
  repairs,
  batteries,
  offline,
  radios,
  addons,
  outages,
  series,
  summary,
  fmtNum,
  when,
  dur,
  pct,
  synology,
  nasOk,
  coordinator,
  diskPercent,
  network,
  load,
  groupUpdates,
  storage,
  glancesNet,
  fmtRate,
} from './logic.js';

const VERSION = '0.4.1';
const DESIGN_W = 1280;
const DESIGN_H = 1024;
const HOUR = 3600000;

// ---------- Symbole (Material Design Icons, Pfade) ----------

const svg = (d, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const I = {
  ok: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-2 15-5-5 1.4-1.4 3.6 3.6 7.6-7.6L19 8z',
  warn: 'M1 21h22L12 2zm12-3h-2v-2h2zm0-4h-2v-4h2z',
  up: 'M12 3 5 10h4v6h6v-6h4zM5 18h14v3H5z',
  wrench: 'M22.7 19 13.6 9.9c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z',
  save: 'M17 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7zm-5 16a3 3 0 1 1 0-6 3 3 0 0 1 0 6zm3-10H5V5h10z',
  radio: 'M4 13h16a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1zm1 5h2v-2H5zm4 0h2v-2H9zm2-8.5V12h2V9.5zM12 4a8 8 0 0 0-5.7 2.3l1.4 1.4A6 6 0 0 1 12 6a6 6 0 0 1 4.3 1.7l1.4-1.4A8 8 0 0 0 12 4z',
  globe: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.9 6h-3a15 15 0 0 0-1.3-3.9A8 8 0 0 1 18.9 8zM12 4c.8 1.2 1.5 2.5 1.9 4h-3.8c.4-1.5 1.1-2.8 1.9-4zM4.3 14a8 8 0 0 1 0-4h3.4a16 16 0 0 0 0 4zm.8 2h3a15 15 0 0 0 1.3 3.9A8 8 0 0 1 5.1 16zm3-8h-3a8 8 0 0 1 4.3-3.9C8.8 5.3 8.4 6.6 8.1 8zM12 20c-.8-1.2-1.5-2.5-1.9-4h3.8c-.4 1.5-1.1 2.8-1.9 4zm2.3-6H9.7a14 14 0 0 1 0-4h4.6a14 14 0 0 1 0 4zm.3 5.9c.6-1.2 1-2.5 1.3-3.9h3a8 8 0 0 1-4.3 3.9zM16.3 14a16 16 0 0 0 0-4h3.4a8 8 0 0 1 0 4z',
  off: 'M2 5.3 3.3 4 20 20.7 18.7 22l-3-3H4V8h2.3zM20 8v10.2L9.8 8z',
  reload: 'M17.65 6.35A7.96 7.96 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4z',
  broom: 'M19.36 2.72 20.78 4.14 15.06 9.85c1.07 1.54 1.22 3.39.32 4.59L9.06 8.12c1.2-.9 3.05-.75 4.59.32zM5.93 17.57c-2.01-2.01-3.24-4.41-3.58-6.65l4.88-2.09 7.44 7.44-2.09 4.88c-2.24-.34-4.64-1.57-6.65-3.58z',
  chk: 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z',
};

const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Aussehen: dieselben Farben, Schrift und Abstände wie die anderen Wall-Panel-Karten ----------

const STYLE = `
:host{display:block;position:relative;overflow:hidden;box-sizing:border-box;font-family:Inter,Roboto,system-ui,sans-serif;background:var(--bg);
  --bg:#F2F4F6;--card:#FFFFFF;--inner:#EEF1F4;--line:#D9DFE5;--text:#16202A;--muted:#55626E;--border:#B5C0CA;
  --accent:#F2B544;--acc-t:#8A5A00;--good:#1E9E7A;--warn:#C98A00;--bad:#D64545}
:host([data-theme="dark"]){--bg:#0F1418;--card:#182028;--inner:#1F2933;--line:#26313B;--text:#E8EEF2;--muted:#9AA8B4;--border:#33414D;
  --acc-t:#F2B544;--good:#5FD4B1;--warn:#F2B544;--bad:#FF6B6B}
*{box-sizing:border-box}
.stage{position:absolute;left:0;top:0;width:${DESIGN_W}px;height:${DESIGN_H}px;transform-origin:0 0;padding:16px;display:grid;gap:12px;
  grid-template-columns:400px 400px 432px;grid-template-rows:112px 600px minmax(0,1fr);
  background:var(--bg);color:var(--text);font-size:13px;line-height:1.3}
.card{background:var(--card);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:10px;min-width:0;min-height:0;overflow:hidden;position:relative}
h2{margin:0;font-size:11.5px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hd{display:flex;align-items:center;gap:10px;min-height:22px}
.hd.sp{margin-top:6px}
.hd .r{margin-left:auto;white-space:nowrap;font-size:12.5px;color:var(--muted)}
.hd .r b{color:var(--text)}
.ic{width:20px;height:20px;fill:currentColor;flex:none}
.num{font-variant-numeric:tabular-nums}
.mu{color:var(--muted)}
.g{color:var(--good)}.w{color:var(--warn)}.b{color:var(--bad)}
.pill{font-size:12px;font-weight:600;padding:3px 9px;border-radius:20px;background:var(--inner);color:var(--muted);display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.pill.good{background:color-mix(in srgb,var(--good) 16%,transparent);color:var(--good)}
.pill.warn{background:color-mix(in srgb,var(--warn) 18%,transparent);color:var(--warn)}
.pill.bad{background:color-mix(in srgb,var(--bad) 16%,transparent);color:var(--bad)}
button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;background:none;border:0;padding:0;text-align:left}

/* Kopf */
.head{grid-column:1 / -1;flex-direction:row;align-items:center;gap:22px;padding:18px 14px 18px 24px}
.head[data-level="warn"]{box-shadow:inset 0 0 0 3px color-mix(in srgb,var(--warn) 70%,transparent)}
.head[data-level="bad"]{box-shadow:inset 0 0 0 3px var(--bad)}
.badge{width:64px;height:64px;border-radius:16px;display:grid;place-items:center;flex:none;background:color-mix(in srgb,var(--good) 16%,transparent);color:var(--good)}
.badge .ic{width:38px;height:38px}
.head[data-level="warn"] .badge{background:color-mix(in srgb,var(--warn) 20%,transparent);color:var(--warn)}
.head[data-level="bad"] .badge{background:color-mix(in srgb,var(--bad) 16%,transparent);color:var(--bad)}
.ttl{font-size:30px;font-weight:800;letter-spacing:-.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sub{font-size:14px;color:var(--muted);margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.htxt{min-width:0;flex:1}
.today{width:500px;flex:none;background:var(--inner);border-radius:10px;padding:8px 14px}
.today h2{font-size:11px}
.stats{display:grid;grid-template-columns:.7fr .85fr 1.5fr 1.05fr .8fr;gap:10px;margin-top:6px}
.stats div{display:flex;flex-direction:column;min-width:0}
.stats b{font-size:20px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stats small{font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

/* Zeilen */
.row{display:flex;align-items:center;gap:10px;min-height:44px;border-top:1px solid var(--line);width:100%}
.row:first-child{border-top:0}
.row.sm{min-height:36px}
.ico{width:32px;height:32px;border-radius:8px;background:var(--inner);display:grid;place-items:center;color:var(--muted);flex:none}
.ico .ic{width:18px;height:18px}
.ico.w{background:color-mix(in srgb,var(--warn) 18%,transparent);color:var(--warn)}
.ico.b{background:color-mix(in srgb,var(--bad) 16%,transparent);color:var(--bad)}
.ico.g{background:color-mix(in srgb,var(--good) 16%,transparent);color:var(--good)}
.n{flex:1;min-width:0}
.n b{font-size:14px;font-weight:600;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.n b.l{font-weight:500}
.n small{font-size:12px;color:var(--muted);display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.v{font-size:13px;font-weight:600;white-space:nowrap}
.ver{font-size:12.5px;color:var(--muted);white-space:nowrap}
.ver b{color:var(--text)}
.btn{font-size:12.5px;font-weight:600;padding:6px 12px;border-radius:8px;border:1.5px solid var(--border);white-space:nowrap}
.box{background:var(--inner);border-radius:10px;padding:10px 12px}
.foot{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--muted);margin-top:auto;padding-top:8px;border-top:1px solid var(--line)}
.foot .ic{width:16px;height:16px;fill:var(--good)}
.empty{font-size:13px;color:var(--muted);padding:6px 0}
.kv{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}
.kv>div{background:var(--inner);border-radius:10px;padding:8px 10px;min-width:0}
.kv small{display:block;font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kv b{font-size:15px;font-weight:700;white-space:nowrap}
.kv b em{font-style:normal;font-size:12px;font-weight:500;color:var(--muted);margin-left:2px}

/* Server */
.met{display:grid;grid-template-columns:104px 1fr 66px;align-items:center;gap:10px;height:46px;border-top:1px solid var(--line)}
.met:first-child{border-top:0}
.met small{display:block;font-size:11.5px;color:var(--muted)}
.met b{font-size:14px;font-weight:600;white-space:nowrap}
.met .val{text-align:right;font-size:18px;font-weight:800;white-space:nowrap}
.met .val em{font-style:normal;font-size:12px;font-weight:600;color:var(--muted)}
.spark{height:30px;width:100%;display:block}
.spark path{fill:none;stroke:var(--muted);stroke-width:1.6;vector-effect:non-scaling-stroke}
.spark path.f{fill:color-mix(in srgb,var(--muted) 12%,transparent);stroke:none}
.spark.w path{stroke:var(--warn)}.spark.w path.f{fill:color-mix(in srgb,var(--warn) 15%,transparent)}
.spark.b path{stroke:var(--bad)}.spark.b path.f{fill:color-mix(in srgb,var(--bad) 14%,transparent)}
.bar{height:8px;border-radius:4px;background:var(--line);position:relative;overflow:hidden}
.bar i{position:absolute;left:0;top:0;bottom:0;border-radius:4px;background:var(--muted)}
.bar i.w{background:var(--warn)}.bar i.b{background:var(--bad)}
.bl{display:flex;justify-content:space-between;margin-bottom:6px;gap:8px;white-space:nowrap}
.bl+.bar+.bl{margin-top:12px}

/* Batterien */
.bat{display:grid;grid-template-columns:1fr 90px 46px;align-items:center;gap:10px;height:42px;border-top:1px solid var(--line);width:100%}
.bat:first-child{border-top:0}
.bat .p{text-align:right;font-weight:800;font-size:14px}
.ev .t{width:92px;flex:none;color:var(--muted);white-space:nowrap}

/* untere Reihe: drei oder (mit NAS) vier Karten */
.bottom{grid-column:1 / -1;display:grid;gap:12px;grid-template-columns:400px 400px 432px;min-height:0}
.bottom.four{grid-template-columns:repeat(4,minmax(0,1fr))}
.bottom.four .bat{grid-template-columns:1fr 60px 44px}
.bottom.four .ev .t{width:84px}
.bottom.four .ev .pill{display:none}
.kv.k4{grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
.kv.k4>div{padding:6px 8px}
.kv.k4 b{font-size:14px}
.row .bar{width:70px;flex:none}
.acts{display:flex;align-items:center;gap:8px;margin-top:auto;padding-top:10px;border-top:1px solid var(--line)}
.acts .mu{flex:1;font-size:12.5px}
.acts .btn{display:inline-flex;align-items:center;gap:6px;padding:7px 12px}
.acts .ic{width:16px;height:16px}
`;

/** Kleine Verlaufskurve, Werte 0..max. */
function spark(vals, max, cls = '') {
  if (!vals || vals.length < 2) return `<svg class="spark" viewBox="0 0 200 30"></svg>`;
  // Bereich der Daten mit etwas Luft, damit auch kleine Schwankungen sichtbar sind
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  const span = Math.max(hi - lo, (max || 100) * 0.1);
  lo = Math.max(0, lo - span * 0.25);
  hi = lo + span * 1.5;
  const pts = vals.map((v, i) => `${((i / (vals.length - 1)) * 200).toFixed(1)} ${(28 - ((v - lo) / (hi - lo)) * 26).toFixed(1)}`);
  const d = `M${pts.join(' L')}`;
  return `<svg class="spark ${cls}" viewBox="0 0 200 30" preserveAspectRatio="none"><path class="f" d="${d} V30 H0Z"/><path d="${d}"/></svg>`;
}

const NAS_TXT = { normal: 'in Ordnung', degraded: 'beschädigt', crashed: 'ausgefallen', warning: 'Warnung', failing: 'fällt aus', abnormal: 'auffällig', not_initialized: 'nicht eingerichtet', initialized: 'in Ordnung', background: 'prüft im Hintergrund' };
const nasText = (s) => (s ? NAS_TXT[String(s).toLowerCase()] || s : '–');
const lvl = (v, warn, bad) => (v === null ? '' : v >= bad ? 'b' : v >= warn ? 'w' : '');

class HaSysinfoCard extends HTMLElement {
  setConfig(config) {
    if (!config) throw new Error('ha-sysinfo-card: Konfiguration fehlt');
    for (const k of ['system', 'backup', 'internet']) {
      if (config[k] !== undefined && (typeof config[k] !== 'object' || Array.isArray(config[k]))) throw new Error(`ha-sysinfo-card: "${k}" muss eine Zuordnung sein`);
    }
    if (config.panel !== undefined && config.panel !== false && typeof config.panel !== 'object') throw new Error('ha-sysinfo-card: "panel" muss eine Zuordnung oder false sein');
    if (config.exclude !== undefined && !Array.isArray(config.exclude)) throw new Error('ha-sysinfo-card: "exclude" muss eine Liste sein');
    this._config = { theme: 'light', battery_low: 20, battery_critical: 10, backup_max_age_hours: 50, ...config };
    this._exclude = matcher(this._config.exclude);
    this._teardown();
    this._started = false;
    this._ids = null;
    if (this._hass && this.isConnected) this._start();
  }

  set hass(hass) {
    const old = this._hass;
    this._hass = hass;
    if (!this._config) return;
    if (this.isConnected && !this._started) this._start();
    // Viele Entitäten fließen ein; neu zeichnen höchstens alle paar Sekunden reicht.
    if (!old || old.states !== hass.states) this._queue();
  }

  getCardSize() {
    return 12;
  }

  connectedCallback() {
    if (this._hass && this._config && !this._started) this._start();
  }

  disconnectedCallback() {
    this._teardown();
    this._started = false;
  }

  /** Entitäten aus der Konfiguration, sonst automatisch gefunden. */
  _resolve() {
    const h = this._hass;
    const c = this._config;
    const s = c.system || {};
    const b = c.backup || {};
    const n = c.internet || {};
    const p = c.panel === false ? null : c.panel || {};
    // Erst über den Übersetzungsschlüssel (unabhängig von der Sprache), sonst über das Muster in der ID
    const f = (v, plat, keys, re, prefer) => (v === undefined ? findSensor(h, plat, keys, re, prefer) : v || null);
    const boot = () => {
      if (s.last_boot !== undefined) return s.last_boot || null;
      const byKey = findSensor(h, 'systemmonitor', ['last_boot'], /^sensor\..*(last_boot|letzter_systemstart)/);
      if (byKey) return byKey;
      return Object.keys(h.states).find((id) => id.startsWith('sensor.') && h.entities && h.entities[id] && h.entities[id].platform === 'systemmonitor' && (h.states[id].attributes || {}).device_class === 'timestamp') || null;
    };
    return {
      cpu: f(s.cpu, 'systemmonitor', ['processor_use'], /^sensor\..*processor_use/),
      memory: f(s.memory, 'systemmonitor', ['memory_use_percent'], /^sensor\..*memory_usage$/),
      disk: f(s.disk, 'systemmonitor', ['disk_use_percent'], /^sensor\..*disk_usage/, /_$|disk_use_percent$|nutzung$/),
      temperature: f(s.temperature, 'systemmonitor', ['processor_temperature'], /^sensor\..*processor_temperature/),
      load: f(s.load, 'systemmonitor', ['load_15m', 'load_5m'], /^sensor\..*load_(15|5)m/, /15/),
      swap: f(s.swap, 'systemmonitor', ['swap_use_percent'], /^sensor\..*swap_use_percent/),
      last_boot: boot(),
      database: s.database || null,
      backup_last: f(b.last, 'backup', ['last_successful_automatic_backup'], /^sensor\..*last_successful_automatic_backup$/),
      backup_attempt: f(b.last_attempted, 'backup', ['last_attempted_automatic_backup'], /^sensor\..*last_attempted_automatic_backup$/),
      backup_next: f(b.next, 'backup', ['next_scheduled_automatic_backup'], /^sensor\..*next_scheduled_automatic_backup$/),
      backup_state: f(b.state, 'backup', ['backup_manager_state'], /^sensor\..*backup_manager_state$/),
      ping: n.ping !== undefined ? n.ping || null : findEntity(h, 'ping', /^binary_sensor\./),
      download: f(n.download, 'speedtestdotnet', ['download'], /^sensor\.speedtest.*download/),
      upload: f(n.upload, 'speedtestdotnet', ['upload'], /^sensor\.speedtest.*upload/),
      latency: f(n.latency, 'speedtestdotnet', ['ping'], /^sensor\.speedtest.*ping/),
      p_cpu: p ? f(p.cpu, 'glances', ['cpu_usage'], /^sensor\..*cpu_(usage|auslastung)$/) : null,
      p_memory: p ? f(p.memory, 'glances', ['memory_usage'], /^sensor\..*(memory_usage|arbeitsspeicherauslastung)$/) : null,
      p_temp: p ? f(p.temperature, 'glances', ['temperature'], /^sensor\..*(cpu|thermal).*temp/, /cpu|thermal|core/) : null,
      p_screen: p ? p.screen || null : null,
      p_disk: p ? f(p.disk, 'glances', ['disk_usage'], /^sensor\..*(disk_use_percent|datentragernutzung)$/, /^sensor\.[^.]*?_(datentragernutzung|disk_usage|disk_use_percent)$/) : null,
      p_uptime: p ? f(p.uptime, 'glances', ['uptime'], /^sensor\..*(uptime|betriebszeit)$/) : null,
      p_load: p ? f(p.load, 'glances', ['processor_load'], /^sensor\..*(processor_load|prozessorlast|cpu_load)$/) : null,
      p_swap: p ? f(p.swap, 'glances', ['swap_usage'], /^sensor\..*swap.*(usage|nutzung|percent|prozent)$/) : null,
      p_fan: p ? f(p.fan, 'glances', ['fan_speed'], null) : null,
      p_net: p ? glancesNet(h) : null,
    };
  }

  _start() {
    this._started = true;
    const c = this._config;
    if (!this.shadowRoot) this.attachShadow({ mode: 'open' });
    this.style.height = String(c.height || 'calc(100vh - var(--header-height, 56px))');
    this.shadowRoot.innerHTML = `<style>${STYLE}</style><div class="stage">
      <div class="card head" id="head"><div class="badge" id="badge"></div><div class="htxt"><div class="ttl" id="ttl"></div><div class="sub" id="sub"></div></div>
        <div class="today"><h2>System auf einen Blick</h2><div class="stats num" id="stats"></div></div></div>
      <div class="card" id="c1"></div>
      <div class="card" id="c2"></div>
      <div class="card" id="c3"></div>
      <div class="bottom" id="bottom"><div class="card" id="c4"></div><div class="card" id="c5"></div><div class="card" id="c7"></div><div class="card" id="c6"></div></div>
    </div>`;
    const root = this.shadowRoot;
    const $ = (id) => root.getElementById(id);
    this._el = { stage: root.querySelector('.stage'), head: $('head'), badge: $('badge'), ttl: $('ttl'), sub: $('sub'), stats: $('stats'), c: [1, 2, 3, 4, 5, 6, 7].map((i) => $(`c${i}`)), bottom: $('bottom') };
    root.addEventListener('click', (ev) => this._onClick(ev));
    this._hist = {};
    this._issues = null;
    this._timers = [setInterval(() => this._queue(), 30000), setInterval(() => this._fetch(), 10 * 60000), setInterval(() => this._fetchRepairs(), 5 * 60000)];
    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(() => this._fit());
      this._ro.observe(this);
    }
    this._fit();
    this._queue();
    this._fetch();
    this._fetchRepairs();
  }

  /** Die Entwurfsfläche 1280 × 1024 als Ganzes auf die verfügbare Größe skalieren und mittig setzen. */
  _fit() {
    const stage = this._el && this._el.stage;
    if (!stage) return;
    const w = this.clientWidth;
    const h = this.clientHeight;
    if (!w || !h) return;
    const k = Math.min(w / DESIGN_W, h / DESIGN_H);
    stage.style.transform = `translate(${Math.max(0, (w - DESIGN_W * k) / 2)}px, ${Math.max(0, (h - DESIGN_H * k) / 2)}px) scale(${k})`;
  }

  _teardown() {
    (this._timers || []).forEach((t) => clearInterval(t));
    this._timers = [];
    if (this._ro) this._ro.disconnect();
    this._ro = null;
    if (this._raf) clearTimeout(this._raf);
    this._raf = null;
  }

  _queue() {
    if (this._raf || !this._el) return;
    const wait = Math.max(0, (this._last || 0) + 2000 - Date.now());
    this._raf = setTimeout(() => {
      this._raf = null;
      this._last = Date.now();
      try {
        this._render();
      } catch (e) {
        console.error('ha-sysinfo-card:', e);
      }
    }, wait);
  }

  /** Verlauf: 24 Stunden für die Kurven, 7 Tage für Internet-Abbrüche. */
  async _fetch() {
    const h = this._hass;
    if (!h || !h.callWS) return;
    const ids = this._resolve();
    const now = Date.now();
    const get = async (list, hours) => {
      const entity_ids = list.filter(Boolean);
      if (!entity_ids.length) return {};
      try {
        return await h.callWS({ type: 'history/history_during_period', start_time: new Date(now - hours * HOUR).toISOString(), end_time: new Date(now).toISOString(), entity_ids, minimal_response: true, no_attributes: true, significant_changes_only: false });
      } catch (e) {
        console.warn('ha-sysinfo-card: Verlauf nicht lesbar', e);
        return {};
      }
    };
    const [day, week] = await Promise.all([get([ids.cpu, ids.memory, ids.load, ids.p_load, ids.p_cpu, ids.p_memory], 24), get([ids.ping], 24 * 7)]);
    this._hist = { ...day, ...week, _at: now };
    this._queue();
  }

  async _fetchRepairs() {
    const h = this._hass;
    if (!h || !h.callWS) return;
    try {
      const r = await h.callWS({ type: 'repairs/list_issues' });
      const issues = (r && r.issues) || [];
      if (h.loadBackendTranslation) {
        for (const d of new Set(issues.map((i) => i.domain))) {
          try {
            await h.loadBackendTranslation('issues', d);
          } catch (e) {
            /* ohne Übersetzung bleibt der Kurzname */
          }
        }
      }
      this._issues = issues;
    } catch (e) {
      this._issues = null; // nur Administratoren dürfen Reparaturen lesen
    }
    try {
      this._entries = await h.callWS({ type: 'config_entries/get' });
    } catch (e) {
      this._entries = null;
    }
    this._queue();
  }

  _onClick(ev) {
    const t = ev.target.closest('[data-more],[data-nav],[data-act]');
    if (!t) return;
    if (t.dataset.act) {
      this._browserAction(t.dataset.act, t);
    } else if (t.dataset.more) {
      this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: t.dataset.more }, bubbles: true, composed: true }));
    } else if (t.dataset.nav) {
      history.pushState(null, '', t.dataset.nav);
      window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } }));
    }
  }

  /** Diesen Browser neu laden; mit "clear" vorher Service Worker und Cache-Speicher von Home Assistant löschen (Anmeldung bleibt). */
  async _browserAction(act, btn) {
    if (btn) btn.querySelector('span').textContent = act === 'clear' ? 'wird geleert …' : 'lädt neu …';
    if (act === 'clear') {
      try {
        if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
      } catch (e) {
        console.warn('ha-sysinfo-card: Service Worker nicht entfernt', e);
      }
      try {
        if (window.caches) for (const k of await caches.keys()) await caches.delete(k);
      } catch (e) {
        console.warn('ha-sysinfo-card: Cache nicht geleert', e);
      }
    }
    location.reload();
  }

  _render() {
    const h = this._hass;
    const c = this._config;
    const e = this._el;
    if (!h || !e) return;
    const now = Date.now();
    const dark = c.theme === 'dark' || (c.theme === 'auto' && h.themes && h.themes.darkMode);
    this.setAttribute('data-theme', dark ? 'dark' : 'light');
    const ids = this._resolve();
    const st = (id) => (id ? h.states[id] : null);
    const val = (id) => num(st(id));

    // Daten sammeln
    const upd = updates(h, this._exclude);
    const rep = this._issues ? repairs(this._issues, h.localize) : [];
    const broken = brokenIntegrations(this._entries);
    const weak = weakSignals(h, c.signal_weak || 40, this._exclude);
    const bats = batteries(h, this._exclude);
    const off = offline(h, this._exclude, c.ignore_integrations || []);
    const rad = radios(h);
    const ads = addons(h).slice(0, 3);
    const boot = ts(st(ids.last_boot) && st(ids.last_boot).state);

    const bLast = ts(st(ids.backup_last) && st(ids.backup_last).state);
    const bTry = ts(st(ids.backup_attempt) && st(ids.backup_attempt).state);
    const bNext = ts(st(ids.backup_next) && st(ids.backup_next).state);
    const hasBackup = !!(ids.backup_last || ids.backup_next);
    const backup = hasBackup
      ? { last: bLast, next: bNext, failed: !!(bTry && (!bLast || bTry > bLast + 60000)), stale: !bLast || now - bLast > c.backup_max_age_hours * HOUR, state: st(ids.backup_state) && st(ids.backup_state).state }
      : null;

    const pingSt = st(ids.ping);
    const drops = ids.ping ? outages(this._hist[ids.ping], 'on', now).filter((o) => o.ms >= 60000) : [];
    const internet = ids.ping || ids.download ? { online: pingSt ? pingSt.state === 'on' : null, since: pingSt ? ts(pingSt.last_changed) : null, down: val(ids.download), up: val(ids.upload), ping: val(ids.latency), drops24: drops.filter((o) => now - o.from < 24 * HOUR).length } : null;

    const pc = c.panel === false ? null : c.panel || {};
    const panelIds = [ids.p_cpu, ids.p_memory, ids.p_temp].filter(Boolean);
    const panel = pc && panelIds.length ? { name: pc.name || 'Wall Panel', host: pc.host || 'Raspberry Pi', online: panelIds.some((id) => st(id) && st(id).state !== 'unavailable'), cpu: val(ids.p_cpu), memory: val(ids.p_memory), temp: val(ids.p_temp), screen: st(ids.p_screen), disk: val(ids.p_disk), since: ts(st(ids.p_uptime) && st(ids.p_uptime).state), load: val(ids.p_load), swap: val(ids.p_swap), fan: val(ids.p_fan), net: ids.p_net, ids } : null;

    const warnings = [];
    const dp = ids.disk ? null : diskPercent(h);
    const disk = ids.disk ? val(ids.disk) : dp && dp.pct;
    const net = network(h);
    const coord = c.coordinator === false ? null : coordinator(h);
    const nas = c.nas === false ? null : synology(h);
    if (coord && !coord.online) warnings.push(`${coord.name} nicht erreichbar`);
    if (nas) for (const w of this._nasWarnings(nas)) warnings.push(w);
    const sto = c.storage === false ? null : storage(h, c.storage || {});
    if (sto && !sto.online) warnings.push(`${(c.storage && c.storage.name) || 'Hausspeicher'} nicht erreichbar`);
    else if (sto && sto.emergency && sto.emergency.cls) warnings.push(`Notstrom ${sto.emergency.text}`);
    if (disk !== null && disk >= 85) warnings.push(`Festplatte ${fmtNum(disk)} % voll`);
    const temp = val(ids.temperature);
    if (temp !== null && temp >= 80) warnings.push(`Server ${fmtNum(temp)} °C heiß`);

    for (const b of broken) warnings.push(`${b.title} läuft nicht`);
    const sum = summary({ updates: upd.pending, repairs: rep, batteries: bats, batteryLow: c.battery_low, batteryCritical: c.battery_critical, backup, offline: off.devices, internet, panel, warnings });

    // Kopf
    e.head.dataset.level = sum.level;
    e.badge.innerHTML = svg(sum.level === 'good' ? I.ok : I.warn);
    e.ttl.textContent = sum.title;
    e.sub.textContent = sum.items.length ? sum.items.slice(0, 4).join(' · ') : `${off.total} Geräte melden sich · ${upd.total} Pakete aktuell${bLast ? ` · Backup ${when(bLast, now)}` : ''}`;
    const nU = upd.pending.length;
    e.stats.innerHTML = [
      `<div><b class="${nU ? 'w' : 'g'}">${nU}</b><small>Updates</small></div>`,
      `<div><b class="${rep.length ? 'w' : ''}">${this._issues ? rep.length : '–'}</b><small>Reparaturen</small></div>`,
      `<div><b class="${!backup ? '' : backup.stale || backup.failed ? 'b' : 'g'}">${backup ? esc(when(bLast, now)) : '–'}</b><small>letztes Backup</small></div>`,
      `<div><b>${off.total}</b><small>Geräte${off.devices.length ? ` · ${off.devices.length} offline` : ''}</small></div>`,
      `<div><b>${boot ? esc(this._uptime(now - boot)) : '–'}</b><small>Laufzeit</small></div>`,
    ].join('');

    e.c[0].innerHTML = this._cardUpdates({ ...upd, pending: groupUpdates(h, upd.pending) }, rep, broken);
    e.c[1].innerHTML = this._cardBackupNet(backup, internet, rad, off, ids, now, coord) + this._blockHA(h, now);
    e.c[2].innerHTML = this._cardServer(ids, ads, panel, now, val, { disk, dp, net });
    e.c[3].innerHTML = this._cardBatteries(bats, sto);
    e.c[4].innerHTML = this._cardOffline(off, now, weak);
    e.c[5].innerHTML = this._cardEvents({ bLast, bTry, backup, boot, drops, off, now });
    e.bottom.classList.toggle('four', !!nas);
    e.c[6].style.display = nas ? '' : 'none';
    if (nas) e.c[6].innerHTML = this._cardNas(nas);
  }

  _nasWarnings(nas) {
    const w = [];
    if (!nas.online) return [`${nas.name} nicht erreichbar`];
    for (const v of nas.volumes) {
      if (!nasOk(v.status)) w.push(`${nas.name}: ${v.name} ${nasText(v.status)}`);
      else if (v.pct !== null && v.pct >= 85) w.push(`${nas.name}: ${v.name} ${fmtNum(v.pct)} % voll`);
    }
    for (const d of nas.drives) {
      if (d.badSectors || d.lowLife || !nasOk(d.status) || !nasOk(d.smart)) w.push(`${nas.name}: ${d.name} prüfen`);
      else if (d.temp !== null && d.temp >= 55) w.push(`${nas.name}: ${d.name} ${fmtNum(d.temp)} °C`);
    }
    if (nas.insecure) w.push(`${nas.name}: Sicherheitsberater meldet Probleme`);
    return w;
  }

  _cardNas(nas) {
    const warn = this._nasWarnings(nas);
    const vols = nas.volumes
      .slice(0, 2)
      .map((v) => {
        const ok = nasOk(v.status);
        const cls = !ok ? 'b' : lvl(v.pct, 80, 90);
        return `<button class="row sm" data-more="${esc(v.id)}"><div class="n"><b>${esc(v.name)}</b><small class="${ok ? '' : 'b'}">${esc(nasText(v.status))}</small></div><div class="bar"><i class="${cls}" style="width:${Math.max(3, v.pct || 0)}%"></i></div><span class="v num ${cls}">${fmtNum(v.pct)} %</span></button>`;
      })
      .join('');
    const drives = nas.drives
      .slice(0, 4)
      .map((d) => {
        const bad = d.badSectors || d.lowLife || !nasOk(d.status) || !nasOk(d.smart);
        const sub = d.badSectors ? 'defekte Sektoren' : d.lowLife ? 'Lebensdauer fast erreicht' : !nasOk(d.status) ? nasText(d.status) : !nasOk(d.smart) ? `SMART ${nasText(d.smart)}` : 'in Ordnung';
        return `<button class="row sm" data-more="${esc(d.id)}"><div class="n"><b>${esc(d.name)}</b><small class="${bad ? 'b' : ''}">${esc(sub)}</small></div><span class="v num ${lvl(d.temp, 50, 55)}">${d.temp !== null ? `${fmtNum(d.temp)} °C` : ''}</span></button>`;
      })
      .join('');
    const nd = nas.down !== null || nas.up !== null;
    return `<div class="hd"><h2>NAS</h2><span class="r">${esc(nas.name)} · <span class="pill ${!nas.online ? 'bad' : warn.length ? 'warn' : 'good'}">${!nas.online ? 'offline' : warn.length ? 'prüfen' : 'in Ordnung'}</span></span></div>
      <div>${vols}${drives}</div>
      <div class="kv k4 num" style="margin-top:auto"><div><small>CPU</small><b class="${lvl(nas.cpu, 80, 95)}">${fmtNum(nas.cpu)}<em>%</em></b></div><div><small>RAM</small><b class="${lvl(nas.memory, 85, 95)}">${fmtNum(nas.memory)}<em>%</em></b></div><div><small>Temp.</small><b class="${lvl(nas.temp, 60, 70)}">${fmtNum(nas.temp)}<em>°C</em></b></div>${
        nd ? `<div><small>Netz ↓↑</small><b>${fmtNum(nas.down, nas.down < 10 ? 1 : 0)}<em>/</em>${fmtNum(nas.up, nas.up < 10 ? 1 : 0)}</b></div>` : `<div><small>Sicherheit</small><b class="${nas.insecure ? 'w' : 'g'}">${nas.insecure ? 'prüfen' : 'ok'}</b></div>`
      }</div>`;
  }

  _uptime(ms) {
    const d = Math.floor(ms / (24 * HOUR));
    return d >= 1 ? `${d} T` : `${Math.floor(ms / HOUR)} Std.`;
  }

  _cardUpdates(upd, rep, broken) {
    const n = upd.pending.length;
    const max = rep.length || broken.length ? 4 : 7;
    const rows = upd.pending
      .slice(0, max)
      .map((u) => u.group ? `<button class="row" data-nav="/config/devices/device/${esc(u.id)}"><div class="ico w">${svg(I.up)}</div><div class="n"><b>${esc(u.title)}</b><small>${esc(u.names.slice(0, 3).join(', '))}${u.count > 3 ? ' …' : ''}</small></div><div class="ver num"><b>${u.count} Pakete</b></div></button>` : `<button class="row" data-more="${esc(u.id)}"><div class="ico w">${svg(I.up)}</div><div class="n"><b>${esc(u.title)}</b><small>${esc(u.inProgress ? 'wird installiert …' : u.skipped ? `${u.src} · übersprungen` : u.src)}</small></div><div class="ver num">${esc(u.from)} → <b>${esc(u.to)}</b></div></button>`)
      .join('');
    const more = n > max ? `${n - max} weitere · ` : '';
    let html = `<div class="hd"><h2>Updates</h2><span class="r">${n ? `<span class="pill warn num">${n} bereit</span>` : '<span class="pill good">aktuell</span>'}</span></div>
      <div>${rows || '<div class="empty">Alles ist auf dem neuesten Stand.</div>'}</div>
      <div class="box" style="display:flex;align-items:center;gap:10px"><span class="mu num" style="flex:1">${more}${upd.current} ${upd.current === 1 ? 'Paket ist' : 'Pakete sind'} aktuell</span><button class="btn" data-nav="/config/updates">Alle anzeigen</button></div>`;
    if (this._issues) {
      html += `<div class="hd sp"><h2>Reparaturen</h2><span class="r">${rep.length ? `<span class="pill warn">${rep.length} offen</span>` : '<span class="pill good">keine</span>'}</span></div>`;
      html += rep.length
        ? `<div>${rep
            .slice(0, 3)
            .map((r) => `<button class="row" data-nav="/config/repairs"><div class="ico ${r.severity === 'error' || r.severity === 'critical' ? 'b' : 'w'}">${svg(I.wrench)}</div><div class="n"><b>${esc(r.title)}</b><small>${esc(r.sub)}</small></div></button>`)
            .join('')}</div>`
        : '<div class="empty">Home Assistant meldet keine Probleme.</div>';
    }
    if (this._entries) {
      const nb = broken.length;
      html += `<div class="hd sp"><h2>Integrationen</h2><span class="r">${nb ? `<span class="pill warn">${nb} ${nb === 1 ? 'läuft' : 'laufen'} nicht</span>` : `<span class="pill good">alle laufen</span>`}</span></div>`;
      html += nb
        ? `<div>${broken
            .slice(0, rep.length ? 2 : 4)
            .map((b) => `<button class="row" data-nav="/config/integrations/integration/${esc(b.domain)}"><div class="ico ${b.retry ? 'w' : 'b'}">${svg(I.warn)}</div><div class="n"><b>${esc(b.title)}</b><small>${esc(b.sub)}</small></div></button>`)
            .join('')}</div>`
        : `<div class="empty">${this._entries.filter((x) => !x.disabled_by).length} Integrationen sind geladen.</div>`;
    }
    return html;
  }

  /** Home Assistant in Zahlen. */
  _blockHA(h, now) {
    const ids = Object.keys(h.states);
    const autos = ids.filter((id) => id.startsWith('automation.'));
    const aOn = autos.filter((id) => h.states[id].state === 'on').length;
    const aBad = autos.filter((id) => h.states[id].state === 'unavailable').length;
    const unav = ids.filter((id) => h.states[id].state === 'unavailable').length;
    const integ = this._entries ? new Set(this._entries.filter((x) => !x.disabled_by).map((x) => x.domain)).size : null;
    const last = autos.map((id) => ({ id, t: ts((h.states[id].attributes || {}).last_triggered) })).filter((x) => x.t).sort((a, b) => b.t - a.t)[0];
    const ver = (h.config && h.config.version) || '';
    return `<div class="hd sp"><h2>Home Assistant</h2><span class="r">${ver ? `Version <b>${esc(ver)}</b>` : ''}</span></div>
      <div class="kv num"><div><small>Integrationen</small><b>${integ === null ? '–' : integ}</b></div><div><small>Entitäten</small><b>${ids.length}${unav ? `<em class="w"> · ${unav} weg</em>` : ''}</b></div><div><small>Automationen</small><b>${aOn}<em>/ ${autos.length}${aBad ? ` · ${aBad} kaputt` : ''}</em></b></div></div>
      ${last ? `<button class="row sm" data-more="${esc(last.id)}" style="border-top:0"><div class="n"><small>Zuletzt ausgelöst</small><b class="l">${esc((h.states[last.id].attributes || {}).friendly_name || last.id)}</b></div><span class="v mu">${esc(when(last.t, now))}</span></button>` : ''}`;
  }

  _cardBackupNet(backup, net, rad, off, ids, now, coord) {
    let html = '';
    if (backup) {
      const ok = !backup.stale && !backup.failed;
      const running = backup.state && !/idle/.test(backup.state);
      html += `<div class="hd"><h2>Backup</h2><span class="r"><span class="pill ${ok ? 'good' : 'bad'}">${running ? 'läuft gerade' : ok ? 'in Ordnung' : backup.failed ? 'fehlgeschlagen' : 'zu alt'}</span></span></div>
        <button class="row" style="border-top:0" data-nav="/config/backup"><div class="ico ${ok ? 'g' : 'b'}">${svg(I.save)}</div><div class="n"><b>${backup.last ? `Letztes Backup ${esc(when(backup.last, now))}` : 'Noch kein automatisches Backup'}</b><small>${backup.last ? `vor ${esc(dur(now - backup.last, true))}` : 'unter Einstellungen → System → Backups einrichten'}</small></div></button>
        <div class="kv num"><div><small>Nächstes</small><b>${esc(backup.next ? when(backup.next, now) : '–')}</b></div><div><small>Alter</small><b class="${backup.stale ? 'b' : ''}">${backup.last ? esc(dur(now - backup.last, false)) : '–'}</b></div><div><small>Letzter Versuch</small><b class="${backup.failed ? 'b' : 'g'}">${backup.failed ? 'Fehler' : 'ok'}</b></div></div>`;
    } else {
      html += `<div class="hd"><h2>Backup</h2></div><div class="empty">Keine Backup-Sensoren gefunden. Automatische Backups einrichten oder <code>backup:</code> in der Karte eintragen.</div>`;
    }
    const c = this._config.internet || {};
    if (net) {
      const ok = net.online !== false;
      const planD = Number(c.plan_down) || null;
      const planU = Number(c.plan_up) || null;
      const slow = planD && net.down !== null && net.down < planD * 0.5;
      html += `<div class="hd sp"><h2>Internet</h2><span class="r">${net.online === null ? '' : `<span class="pill ${ok ? 'good' : 'bad'}">${ok ? 'online' : 'offline'}</span>`}</span></div>
        <button class="row" style="border-top:0" ${ids.ping ? `data-more="${esc(ids.ping)}"` : ''}><div class="ico ${ok ? 'g' : 'b'}">${svg(I.globe)}</div><div class="n"><b>${net.since ? `${ok ? 'Verbunden' : 'Weg'} seit ${esc(dur(now - net.since, true))}` : 'Internet'}</b><small>${esc([c.name, net.drops24 ? `${net.drops24} ${net.drops24 === 1 ? 'Abbruch' : 'Abbrüche'} in 24 Std.` : ids.ping ? 'keine Abbrüche in 24 Std.' : ''].filter(Boolean).join(' · '))}</small></div></button>
        <div class="kv num"><div><small>Download</small><b class="${slow ? 'w' : ''}">${fmtNum(net.down)}<em>${planD ? `/ ${planD}` : 'Mbit/s'}</em></b></div><div><small>Upload</small><b>${fmtNum(net.up)}<em>${planU ? `/ ${planU}` : 'Mbit/s'}</em></b></div><div><small>Ping</small><b>${fmtNum(net.ping)}<em>ms</em></b></div></div>`;
    }
    if (rad.length) {
      const offIds = new Set(off.devices.map((d) => d.id));
      html += `<div class="hd sp"><h2>Funknetze</h2><span class="r">Geräte</span></div><div class="kv num">${rad
        .slice(0, 3)
        .map((r) => {
          const offN = r.devices.filter((d) => offIds.has(d)).length;
          return `<div><small>${esc(r.name)}</small><b>${r.devices.length}${offN ? `<em class="b"> · ${offN} offline</em>` : ''}</b></div>`;
        })
        .join('')}</div>`;
    }
    if (coord) {
      const t = Math.max(coord.core || 0, coord.zigbee || 0) || null;
      const sub = ['Zigbee-Koordinator', coord.ethernet === null ? '' : coord.ethernet ? 'LAN verbunden' : 'LAN getrennt', coord.mode ? `Modus ${coord.mode}` : '', coord.fwUpdates ? 'Firmware-Update bereit' : ''].filter(Boolean).join(' · ');
      if (!rad.length) html += `<div class="hd sp"><h2>Funknetze</h2></div>`;
      html += `<button class="row" style="${rad.length ? '' : 'border-top:0'}" data-more="${esc(coord.id)}"><div class="ico ${coord.online ? 'g' : 'b'}">${svg(I.radio)}</div><div class="n"><b>${esc(coord.name)}</b><small>${esc(sub)}</small></div><span class="v num ${lvl(t, 65, 75)}">${t ? `${fmtNum(t)} °C` : ''}</span></button>`;
    }
    return html;
  }

  _cardServer(ids, ads, panel, now, val, x = {}) {
    const c = this._config;
    const S = this._hass.states;
    const hs = (id) => (this._hist && id ? series(this._hist[id], now - 24 * HOUR, now, 48) : []);
    const met = (id, label, sub, v, unit, max, warn, bad, dig = 0) =>
      id ? `<button class="met" data-more="${esc(id)}"><div><small>${label}</small><b>${sub}</b></div>${spark(hs(id), max, lvl(v, warn, bad))}<div class="val num ${lvl(v, warn, bad)}">${fmtNum(v, dig)}<em> ${unit}</em></div></button>` : '';
    const tile = (label, value, cls = '') => `<div><small>${label}</small><b class="${cls}">${value}</b></div>`;
    const net2 = (a, b, unit) => {
      if (/^(B|kB|KiB)\/s$|^$/.test(unit || '')) {
        const x1 = fmtRate(a, unit).split(' ');
        const x2 = fmtRate(b, unit).split(' ');
        if (x1[1] === x2[1]) return `${x1[0]}<em>/</em> ${x2[0]}<em>${esc(x1[1] || '')}</em>`;
        return `${esc(x1.join(' '))}<em>/</em> ${esc(x2.join(' '))}`;
      }
      return `${fmtNum(a, a < 10 ? 1 : 0)}<em>/</em> ${fmtNum(b, b < 10 ? 1 : 0)}<em>${esc(unit)}</em>`;
    };
    /** Server und Wall Panel haben denselben Aufbau: Kopf, drei Kurven (CPU, RAM, Temperatur oder Last), vier Kacheln. */
    const block = (o, first) => {
      const third = met(o.loadId, 'Systemlast', 'Ø 15 Minuten', o.load, '', 4, 2, 4, 2);
      const mets = met(o.cpuId, 'Prozessor', 'CPU', o.cpu, '%', 100, 80, 95) + met(o.memId, 'Arbeitsspeicher', 'RAM', o.mem, '%', 100, 85, 95) + third;
      const tiles = [
        o.disk !== null && o.disk !== undefined ? tile('Festplatte', `${fmtNum(o.disk)}<em>% belegt</em>`, lvl(o.disk, 80, 90)) : '',
        tile('Temperatur', `${fmtNum(o.temp)}<em>°C</em>`, lvl(o.temp, o.tw, o.tb)),
        o.net ? tile('Netz ↓ / ↑', o.net) : '',
        ...(o.extra || []),
      ].filter(Boolean);
      const right = [o.right, o.since ? `läuft <b>${esc(dur(now - o.since, false))}</b>` : ''].filter(Boolean).join(' · ');
      return `<div class="hd${first ? '' : ' sp'}"><h2>${esc(o.title)}</h2><span class="r">${right}${o.online === undefined ? '' : ` · <span class="pill ${o.online ? 'good' : 'bad'}">${o.online ? 'online' : 'offline'}</span>`}</span></div>
        ${mets ? `<div>${mets}</div>` : o.empty || ''}
        ${tiles.length ? `<div class="kv k4 num">${tiles.slice(0, 4).join('')}</div>` : ''}`;
    };
    const boot = ts(ids.last_boot && S[ids.last_boot] && S[ids.last_boot].state);
    const db = val(ids.database);
    const dbUnit = (ids.database && S[ids.database] && S[ids.database].attributes.unit_of_measurement) || 'MB';
    const sn = x.net;
    let html = block(
      {
        title: 'Server', right: esc(c.server_name || 'Home Assistant'), since: boot, online: true,
        cpuId: ids.cpu, cpu: val(ids.cpu), memId: ids.memory, mem: val(ids.memory),
        temp: val(ids.temperature), tw: 75, tb: 85,
        loadId: ids.load, load: val(ids.load), loadLabel: 'Ø 5 Minuten', swap: val(ids.swap),
        disk: x.disk !== undefined ? x.disk : val(ids.disk),
        net: sn ? net2(sn.in, sn.out, sn.unit) : null,
        extra: [db !== null ? tile('Datenbank', `${fmtNum(db, db < 10 ? 1 : 0)}<em>${esc(dbUnit)}</em>`) : ''],
        empty: '<div class="empty">Integration „System Monitor“ hinzufügen und Prozessor, Arbeitsspeicher und Temperatur aktivieren.</div>',
      },
      true,
    );
    if (ads.length && !panel) {
      html += `<div class="hd sp"><h2>Add-ons nach Last</h2></div><div class="num">${ads
        .slice(0, 3)
        .map((a) => `<div class="row sm"><div class="n"><b class="l">${esc(a.name)}</b></div><span class="v">CPU ${fmtNum(a.cpu, a.cpu < 10 ? 1 : 0)} %${a.memory !== null && a.memory !== undefined ? ` · RAM ${fmtNum(a.memory, a.memory < 10 ? 1 : 0)} %` : ''}</span></div>`)
        .join('')}</div>`;
    }
    if (panel) {
      const P = panel.ids;
      const scr = panel.screen ? (panel.screen.state === 'on' ? 'an' : panel.screen.state === 'off' ? 'aus' : '–') : null;
      const u = (id) => (id && S[id] ? (S[id].attributes || {}).unit_of_measurement || '' : '');
      html += block({
        title: panel.name, right: scr !== null ? `Bildschirm <b>${scr}</b>` : esc(panel.host), since: panel.since, online: panel.online,
        cpuId: P.p_cpu, cpu: panel.cpu, memId: P.p_memory, mem: panel.memory,
        temp: panel.temp, tw: 70, tb: 80,
        loadId: P.p_load, load: panel.load, loadLabel: 'Ø 15 Minuten', swap: panel.swap,
        disk: panel.disk,
        net: panel.net ? net2(val(panel.net.rx), val(panel.net.tx), u(panel.net.rx)) : null,
        extra: [panel.fan !== null ? tile('Lüfter', `${fmtNum(panel.fan)}<em>/min</em>`) : ''],
      });
    }
    if (c.browser_buttons !== false && (panel || c.browser_buttons)) {
      html += `<div class="acts"><span class="mu">Dieser Browser</span><button class="btn" data-act="reload">${svg(I.reload)}<span>Neu laden</span></button><button class="btn" data-act="clear">${svg(I.broom)}<span>Cache leeren</span></button></div>`;
    }
    return html;
  }

  _cardBatteries(bats, sto) {
    const c = this._config;
    const low = bats.filter((b) => b.level < c.battery_low);
    const show = bats.slice(0, Math.max(sto ? 3 : 4, Math.min(low.length, sto ? 5 : 6)));
    let srow = '';
    if (sto) {
      const kw = sto.watts === null ? '' : Math.abs(sto.watts) < 20 ? 'ruht' : `${sto.watts > 0 ? 'lädt' : 'entlädt'} ${Math.abs(sto.watts) >= 1000 ? `${fmtNum(Math.abs(sto.watts) / 1000, 1)} kW` : `${fmtNum(Math.abs(sto.watts))} W`}`;
      const sub = sto.online ? [kw, sto.emergency ? `Notstrom ${sto.emergency.text}` : sto.autarky !== null ? `Autarkie ${fmtNum(sto.autarky)} %` : ''].filter(Boolean).join(' · ') : 'nicht erreichbar';
      srow = `<button class="bat" style="grid-template-columns:1fr 56px 46px" data-more="${esc(sto.id)}"><div class="n"><b>${esc((c.storage && c.storage.name) || 'Hausspeicher')}</b><small class="${!sto.online ? 'b' : sto.emergency && sto.emergency.cls ? sto.emergency.cls : ''}">${esc(sub)}</small></div><div class="bar"><i style="width:${Math.max(3, sto.level || 0)}%"></i></div><div class="p">${sto.online ? `${fmtNum(sto.level)} %` : '–'}</div></button>`;
    }
    const rest = bats.length - show.length;
    const cls = (l) => (l < c.battery_critical ? 'b' : l < c.battery_low ? 'w' : '');
    return `<div class="hd"><h2>Batterien</h2><span class="r num"><b>${low.length}</b> unter ${c.battery_low} % · ${bats.length} Geräte</span></div>
      <div class="num">${srow}${
        show
          .map((b) => `<button class="bat" data-more="${esc(b.id)}"><div class="n"><b>${esc(b.name)}</b>${b.type || b.low ? `<small>${esc(b.low ? 'meldet „schwach“' : b.type)}</small>` : ''}</div><div class="bar"><i class="${cls(b.level)}" style="width:${Math.max(3, b.level)}%"></i></div><div class="p ${cls(b.level)}">${b.low ? 'leer' : `${b.level} %`}</div></button>`)
          .join('') || '<div class="empty">Keine Geräte mit Batterie gefunden.</div>'
      }</div>
      ${rest > 0 ? `<div class="foot">${svg(I.chk)}${rest} weitere Geräte mit vollerer Batterie</div>` : ''}`;
  }

  _cardOffline(off, now, weak = []) {
    const n = off.devices.length;
    const maxOff = weak.length ? 3 : 5;
    return `<div class="hd"><h2>Nicht erreichbar</h2><span class="r">${n ? `<span class="pill bad">${n} ${n === 1 ? 'Gerät' : 'Geräte'}</span>` : '<span class="pill good">alle da</span>'}</span></div>
      <div>${
        off.devices
          .slice(0, maxOff)
          .map((d) => `<button class="row" ${off.entities ? `data-more="${esc(d.id)}"` : `data-nav="/config/devices/device/${esc(d.id)}"`}><div class="ico b">${svg(I.off)}</div><div class="n"><b>${esc(d.name)}</b><small>${esc([d.src, d.since ? `seit ${dur(now - d.since, true)} weg` : ''].filter(Boolean).join(' · '))}</small></div></button>`)
          .join('') || '<div class="empty">Alle Geräte melden sich.</div>'
      }</div>
      ${weak.length ? `<div class="hd sp"><h2>Schwaches Signal</h2><span class="r">Zigbee-Linkqualität</span></div><div>${weak.slice(0, 2).map((w) => `<button class="row sm" data-more="${esc(w.id)}"><div class="n"><b class="l">${esc(w.name)}</b></div><span class="v w">${fmtNum(w.lqi)} LQI</span></button>`).join('')}</div>` : ''}
      <div class="foot">${svg(I.chk)}${off.total - n} von ${off.total} ${off.entities ? 'Entitäten' : 'Geräten'} melden sich${n > maxOff ? ` · ${n - maxOff} weitere offline` : ''}</div>`;
  }

  _cardEvents({ bLast, bTry, backup, boot, drops, off, now }) {
    const ev = [];
    if (bLast) ev.push({ t: bLast, text: 'Backup erstellt', pill: ['good', 'ok'] });
    if (backup && backup.failed && bTry) ev.push({ t: bTry, text: 'Backup fehlgeschlagen', pill: ['bad', 'Backup'] });
    if (boot) ev.push({ t: boot, text: 'Server neu gestartet', pill: ['', 'Neustart'] });
    for (const d of drops) ev.push({ t: d.from, text: d.to ? `Internet ${dur(d.ms)} weg` : 'Internet weg', pill: [d.to ? 'warn' : 'bad', 'Internet'] });
    for (const d of off.devices) if (d.since) ev.push({ t: d.since, text: `${d.name} nicht erreichbar`, pill: ['bad', d.src || 'Gerät'] });
    const list = ev.filter((x) => now - x.t < 7 * 24 * HOUR).sort((a, b) => b.t - a.t).slice(0, 6);
    return `<div class="hd"><h2>Zuletzt passiert</h2><span class="r">7 Tage</span></div>
      <div class="num ev">${
        list.map((x) => `<div class="row sm"><span class="t">${esc(when(x.t, now))}</span><div class="n"><b class="l">${esc(x.text)}</b></div><span class="pill ${x.pill[0]}">${esc(x.pill[1])}</span></div>`).join('') ||
        '<div class="empty">Nichts Besonderes in den letzten 7 Tagen.</div>'
      }</div>`;
  }

  static getStubConfig() {
    return { theme: 'auto' };
  }
}

if (!customElements.get('ha-sysinfo-card')) {
  customElements.define('ha-sysinfo-card', HaSysinfoCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: 'ha-sysinfo-card',
    name: 'ha-sysinfo-card',
    description: 'Systeminfo auf einen Blick: Updates, Reparaturen, Backup, Server, Internet, Batterien und Geräte, die sich nicht melden.',
  });
  console.info(`%c ha-sysinfo-card ${VERSION} `, 'background:#1E9E7A;color:#FFFFFF;border-radius:3px');
}
