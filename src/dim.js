// Nacht-Stufe und Pause fürs Wall Panel, unabhängig von der Karte.
// Nacht: schwarze Ebene über dem ganzen Dashboard, solange das aktive Theme "wandpanel-dimmen" hat.
// Pause: solange binary_sensor.wandpanel_pause an ist (niemand zu Hause), wird es ganz schwarz und die
// offene Ansicht wird ausgehängt. Damit enden Live-TV, Kamerabilder und Animationen, der Rechner kühlt ab.

const NO_VALUE = ['unavailable', 'unknown', '', undefined, null];

const PAUSE = 'binary_sensor.wandpanel_pause';
const PAUSE_AWAKE = 300000; // so lange bleibt es nach dem letzten Tippen hell, falls doch jemand da ist

const list = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean);
const userOf = (hass) => String((hass.user && hass.user.name) || '').toLowerCase();

/** Einstellungen aus dem aktiven Theme oder null, wenn dieses Gerät nicht gedimmt werden soll. */
export function dimConfig(hass, width) {
  const t = hass && hass.themes;
  const theme = t && t.themes && t.themes[t.theme || t.default_theme];
  if (!theme) return null;
  const level = Math.min(0.9, Number(theme['wandpanel-dimmen']));
  if (!(level > 0)) return null;
  const users = list(theme['wandpanel-benutzer']).map((s) => s.toLowerCase());
  if (users.length ? !users.includes(userOf(hass)) : width < 1000) return null;
  const sec = Number(theme['wandpanel-wach']);
  return { level, awake: (sec > 0 ? sec : 60) * 1000, wake: list(theme['wandpanel-wecker']) };
}

/**
 * Pause oder null. Nur das Panel selbst, nicht der Laptop unterwegs: ohne "wandpanel-benutzer" zählt
 * ein Linux-Rechner (Raspberry Pi) ab 1000 px Breite. Wecker und Benutzer dürfen in irgendeinem Theme stehen.
 */
export function pauseConfig(hass, width, nav) {
  const st = hass && hass.states && hass.states[PAUSE];
  if (!st || st.state !== 'on') return null;
  const themes = Object.values((hass.themes && hass.themes.themes) || {});
  const any = (key) => [...new Set(themes.flatMap((t) => list(t[key])))];
  const users = any('wandpanel-benutzer').map((s) => s.toLowerCase());
  const linux = /linux/i.test((nav && nav.platform) || '') && !/android/i.test((nav && nav.userAgent) || '');
  if (users.length ? !users.includes(userOf(hass)) : !linux || width < 1000) return null;
  return { level: 1, awake: PAUSE_AWAKE, wake: any('wandpanel-wecker'), pause: true };
}

/** Hat einer der Wecker (z. B. die Klingel) gerade ausgelöst? */
export function dimWoken(ids, before, states) {
  return ids.some((id) => {
    const a = before[id];
    const b = states[id] && states[id].state;
    if (NO_VALUE.includes(a) || NO_VALUE.includes(b) || a === b) return false;
    return b !== 'off';
  });
}

export function startDim(win) {
  if (win.__wandpanelDim) return;
  win.__wandpanelDim = true;
  const doc = win.document;
  let el = null;
  let cfg = null;
  let before = {};
  let awakeUntil = 0;
  let release = 0;
  let parked = null; // ausgehängte Ansicht { host, panel }

  // Dasselbe macht Home Assistant selbst, wenn der Browser-Tab lange im Hintergrund liegt (partial-panel-resolver).
  const park = () => {
    if (parked) return;
    const ha = doc.querySelector('home-assistant');
    const main = ha && ha.shadowRoot && ha.shadowRoot.querySelector('home-assistant-main');
    const host = main && main.shadowRoot && main.shadowRoot.querySelector('partial-panel-resolver');
    const panel = host && host.lastElementChild;
    const info = panel && ha.hass && (ha.hass.panels || {})[ha.hass.panelUrl];
    // Eingebettete Seiten (iframe, Add-ons) verlören dabei ihren Stand
    if (!info || info.component_name !== 'lovelace') return;
    parked = { host, panel };
    panel.remove();
  };
  const unpark = () => {
    if (!parked) return;
    const { host, panel } = parked;
    parked = null;
    if (!host.lastElementChild) host.appendChild(panel); // sonst wurde inzwischen eine andere Seite geöffnet
  };

  const paint = () => {
    const on = Boolean(cfg) && Date.now() >= awakeUntil;
    if (on && cfg.pause) park();
    else unpark();
    if (!on && !el) return;
    if (!el) {
      el = doc.createElement('div');
      el.id = 'wandpanel-dimmen';
      el.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#000;opacity:0;pointer-events:none;transition:opacity .6s;touch-action:none';
      doc.body.appendChild(el);
      void el.offsetWidth;
    }
    el.style.opacity = on ? String(cfg.level) : '0';
    // Nach dem Wecken noch kurz Berührungen abfangen, damit das erste Tippen nichts schaltet
    el.style.pointerEvents = on || Date.now() < release ? 'auto' : 'none';
  };

  const tick = () => {
    const ha = doc.querySelector('home-assistant');
    const hass = ha && ha.hass;
    cfg = pauseConfig(hass, win.innerWidth, win.navigator) || dimConfig(hass, win.innerWidth);
    if (cfg) {
      if (dimWoken(cfg.wake, before, hass.states)) awakeUntil = Date.now() + cfg.awake;
      before = Object.fromEntries(cfg.wake.map((id) => [id, hass.states[id] && hass.states[id].state]));
    } else before = {};
    paint();
  };

  const touch = (e) => {
    const now = Date.now();
    if (el && el.style.pointerEvents === 'auto') {
      // Dieses Tippen (samt Loslassen und Klick) weckt nur
      release = now + 500;
      e.stopPropagation();
      if (e.cancelable && e.type !== 'pointerdown') e.preventDefault();
      setTimeout(paint, 520);
    }
    awakeUntil = now + (cfg ? cfg.awake : 60000);
    paint();
  };
  for (const type of ['pointerdown', 'pointerup', 'click', 'keydown']) win.addEventListener(type, touch, { capture: true, passive: false });

  win.setInterval(tick, 1000);
  tick();
}
