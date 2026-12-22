// Nacht-Stufe fürs Wall Panel: legt eine schwarze Ebene über das ganze Dashboard, solange das
// aktive Home-Assistant-Theme den Wert "wandpanel-dimmen" hat. Unabhängig von der Karte.

const NO_VALUE = ['unavailable', 'unknown', '', undefined, null];

/** Einstellungen aus dem aktiven Theme oder null, wenn dieses Gerät nicht gedimmt werden soll. */
export function dimConfig(hass, width) {
  const t = hass && hass.themes;
  const theme = t && t.themes && t.themes[t.theme || t.default_theme];
  if (!theme) return null;
  const level = Math.min(0.9, Number(theme['wandpanel-dimmen']));
  if (!(level > 0)) return null;
  const list = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean);
  const users = list(theme['wandpanel-benutzer']).map((s) => s.toLowerCase());
  const user = String((hass.user && hass.user.name) || '').toLowerCase();
  if (users.length ? !users.includes(user) : width < 1000) return null;
  const sec = Number(theme['wandpanel-wach']);
  return { level, awake: (sec > 0 ? sec : 60) * 1000, wake: list(theme['wandpanel-wecker']) };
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

/** Kennung des aktiven Designs; ändert sich, wenn Home Assistant hell/dunkel oder das Theme wechselt. */
export function themeKey(hass) {
  const t = hass && hass.themes;
  return t ? `${t.theme || t.default_theme}|${Boolean(t.darkMode)}` : null;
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
  let look = null;

  const paint = () => {
    const on = Boolean(cfg) && Date.now() >= awakeUntil;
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
    // Zusätze wie Sidebar Organizer merken sich die Farben der Seitenleiste und lesen sie nur bei
    // "settheme" neu. Beim Umschalten per Automation fehlt dieses Ereignis, deshalb hier nachreichen.
    // Nur am window: Home Assistant selbst hört es dort nicht und speichert deshalb nichts.
    const now = themeKey(hass);
    if (look && now && now !== look) win.dispatchEvent(new win.CustomEvent('settheme', { detail: {} }));
    look = now || look;
    cfg = dimConfig(hass, win.innerWidth);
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
