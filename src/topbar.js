// Lupe (Suche) und Sprechblase (Assist) in der Kopfleiste von Home Assistant ausblenden,
// auf dem Wall Panel und auf Handys. Laptop und Tablet behalten beides.

const ICONS = [
  'M9.5,3A6.5,6.5 0 0,1 16,9.5C16,11.11 15.41,12.59 14.44,13.73L14.71,14H15.5L20.5,19L19,20.5L14,15.5V14.71L13.73,14.44C12.59,15.41 11.11,16 9.5,16A6.5,6.5 0 0,1 3,9.5A6.5,6.5 0 0,1 9.5,3M9.5,5C7,5 5,7 5,9.5C5,12 7,14 9.5,14C12,14 14,12 14,9.5C14,7 12,5 9.5,5Z', // mdiMagnify
  'M9,22A1,1 0 0,1 8,21V18H4A2,2 0 0,1 2,16V4C2,2.89 2.9,2 4,2H20A2,2 0 0,1 22,4V16A2,2 0 0,1 20,18H13.9L10.2,21.71C10,21.9 9.75,22 9.5,22V22H9M10,16V19.08L13.08,16H20V4H4V16H10M17,11H15V9H17V11M13,11H11V9H13V11M9,11H7V9H9V11Z', // mdiCommentProcessingOutline
];
const KEYS = ['ui.panel.lovelace.menu.search_home_assistant', 'ui.panel.lovelace.menu.assist_tooltip'];

/** Wall Panel: Linux-Rechner (Raspberry Pi) ab 1000 px. Handy: iPhone oder Android-Telefon. */
export function hidesSearch(width, nav) {
  const ua = (nav && nav.userAgent) || '';
  if (/iPhone|iPod/.test(ua) || /Android.*Mobile/.test(ua)) return true;
  return /linux/i.test((nav && nav.platform) || '') && !/android/i.test(ua) && width >= 1000;
}

const show = (el, on) => {
  const display = on ? '' : 'none';
  if (el.style.display !== display) el.style.display = display;
};

/** Nach jedem Zeichnen der Kopfleiste: Home Assistant benutzt dieselben Elemente für andere Knöpfe weiter. */
export function tidyTopbar(root, active) {
  for (const b of root.querySelectorAll('ha-icon-button[slot="actionItems"]')) show(b, !active || !ICONS.includes(b.path));
  // Auf dem Handy stehen beide im Menü mit den drei Punkten
  for (const menu of root.querySelectorAll('ha-dropdown[slot="actionItems"]')) {
    const items = [...menu.querySelectorAll('ha-dropdown-item')];
    const gone = items.filter((i) => active && KEYS.includes(i.value));
    for (const i of items) show(i, !gone.includes(i));
    show(menu, !items.length || gone.length < items.length); // sonst bliebe ein leeres Menü
  }
}

export function startTopbar(win) {
  if (win.__wandpanelTopbar) return;
  win.__wandpanelTopbar = true;
  const tidy = (el) => {
    if (el.shadowRoot) tidyTopbar(el.shadowRoot, hidesSearch(win.innerWidth, win.navigator));
  };
  win.customElements.whenDefined('hui-root').then(() => {
    const proto = win.customElements.get('hui-root').prototype;
    const updated = proto.updated;
    proto.updated = function (...args) {
      if (updated) updated.apply(this, args);
      tidy(this);
    };
    // Kopfleiste, die schon vor dem Laden dieser Datei da war
    let el = win.document.querySelector('home-assistant');
    for (const tag of ['home-assistant-main', 'ha-panel-lovelace', 'hui-root']) el = el && el.shadowRoot && el.shadowRoot.querySelector(tag);
    if (el) tidy(el);
  });
}
