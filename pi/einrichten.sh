#!/bin/bash
# Richtet den Dienst „wandpanel-pause“ auf dem Raspberry Pi des Wall Panels ein.
# Als normaler Benutzer starten (der, unter dem der Browser läuft), nicht mit sudo.
set -euo pipefail
QUELLE="${QUELLE:-https://raw.githubusercontent.com/renespeaker/ha-sysinfo-card/main/pi}"

if [ "$(id -u)" = 0 ]; then echo "Bitte ohne sudo starten, als der Benutzer, unter dem der Browser läuft."; exit 1; fi

read -rp "Adresse von Home Assistant (z. B. http://homeassistant.local:8123): " HA_URL </dev/tty
read -rsp "Zugangstoken einfügen (wird nicht angezeigt): " HA_TOKEN </dev/tty; echo
read -rp "Klingel-Entität, die den Bildschirm weckt (leer lassen, wenn keine): " WECKER </dev/tty

echo "Prüfe die Verbindung …"
CODE=$(printf 'header = "Authorization: Bearer %s"\n' "$HA_TOKEN" | curl -s -o /dev/null -w '%{http_code}' -m 10 -K - "${HA_URL%/}/api/states/binary_sensor.wandpanel_pause" || true)
case "$CODE" in
  200) echo "Verbindung steht." ;;
  401) echo "Home Assistant lehnt das Token ab. Bitte neu kopieren."; exit 1 ;;
  404) echo "binary_sensor.wandpanel_pause fehlt. Zuerst wandpanel_schonen.yaml in Home Assistant einrichten."; exit 1 ;;
  *) echo "Home Assistant ist unter $HA_URL nicht erreichbar (Antwort: $CODE)."; exit 1 ;;
esac

if ! command -v wlopm >/dev/null; then sudo apt-get update -qq; sudo apt-get install -y wlopm; fi

TMP=$(mktemp); trap 'rm -f "$TMP"' EXIT
curl -fsSL "$QUELLE/wandpanel-pause.py" -o "$TMP"
sudo install -m 755 "$TMP" /usr/local/bin/wandpanel-pause

# Das Token liegt nur hier, lesbar nur für root
printf 'HA_URL=%s\nHA_TOKEN=%s\nWECKER=%s\n' "$HA_URL" "$HA_TOKEN" "$WECKER" | sudo sh -c 'umask 077; cat > /etc/wandpanel-pause.env'

sudo tee /etc/systemd/system/wandpanel-pause.service >/dev/null <<EOF
[Unit]
Description=Wall Panel: Bildschirm aus, wenn niemand zu Hause ist
After=network-online.target
Wants=network-online.target

[Service]
User=$(id -un)
SupplementaryGroups=input
EnvironmentFile=/etc/wandpanel-pause.env
ExecStart=/usr/bin/python3 /usr/local/bin/wandpanel-pause
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable wandpanel-pause.service
sudo systemctl restart wandpanel-pause.service

echo "Test: Der Bildschirm geht jetzt 5 Sekunden aus."
export XDG_RUNTIME_DIR="/run/user/$(id -u)"
for s in "$XDG_RUNTIME_DIR"/wayland-*; do
  [ -S "$s" ] || continue
  export WAYLAND_DISPLAY="$(basename "$s")"
  if wlopm --off '*'; then sleep 5; wlopm --on '*'; echo "Fertig."; exit 0; fi
done
echo "Der Bildschirm ließ sich so nicht schalten. Bitte diese Ausgabe schicken:"
echo "Sitzung: ${XDG_SESSION_TYPE:-unbekannt}"; ls "$XDG_RUNTIME_DIR" | grep -E 'wayland|X11' || true; pgrep -a 'labwc|wayfire|Xorg|cage' || true
