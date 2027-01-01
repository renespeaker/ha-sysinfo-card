# Systeminfo-Karte fürs Wall Panel

Eine Seite für Home Assistant, die auf einen Blick zeigt, ob mit Home Assistant und den Geräten alles in Ordnung ist, gebaut für ein Wall Panel (1280 × 1024, quer). Eine einzige Karte füllt die ganze Ansicht.

![Vorschau mit Beispieldaten, hell](docs/vorschau.png)

![Vorschau mit Beispieldaten, dunkel](docs/vorschau-dunkel.png)

*Vorschau mit ausgedachten Beispieldaten: alle Geräte, Namen und Werte sind erfunden.*

Die Karte hat dasselbe Aussehen wie die anderen Wall-Panel-Karten (`ha-cam-card`, `ha-weather-card`, `ha-flights-card` …): gleiche Kopfzeile, Farben, Schrift und Kartenecken, hell und dunkel, siehe [docs/design-system.md](docs/design-system.md). Grün, Gelb und Rot stehen nur für gut, Warnung und Fehler; alles andere bleibt grau.

## Was die Karte zeigt

- **Kopfzeile als Ampel:** „Alles in Ordnung“ (grün) oder „3 Dinge brauchen dich“ mit den wichtigsten Punkten darunter. Rot bei leeren Batterien, Geräten, die sich nicht melden, fehlendem oder fehlgeschlagenem Backup, Internet-Ausfall, Wall Panel ab 80 °C; Gelb bei Updates, Reparaturen und schwachen Batterien. Rechts Updates, Reparaturen, letztes Backup, Anzahl Geräte und Laufzeit.
- **Updates:** alle `update.*`-Elemente mit „ist → wird“-Version (Home Assistant, Betriebssystem, Add-ons, HACS, Geräte-Firmware). Hat ein Gerät drei oder mehr Updates (z. B. Pakete auf dem NAS), werden sie zu einer Zeile gebündelt. Antippen öffnet das Update.
- **Reparaturen:** die Liste aus *Einstellungen → Reparaturen* (nur für Administratoren lesbar).
- **Integrationen:** welche Integrationen nicht laden oder es gerade erneut versuchen.
- **Backup:** letztes erfolgreiches und nächstes geplantes automatisches Backup; rot, wenn es zu alt ist oder der letzte Versuch fehlschlug.
- **Internet:** online/offline, seit wann, Abbrüche der letzten 24 Stunden, Download/Upload/Ping, auf Wunsch im Vergleich zum gebuchten Tarif.
- **Home Assistant in Zahlen:** Version, Integrationen, Entitäten (davon nicht verfügbar), Automationen (aktiv / gesamt) und welche zuletzt ausgelöst hat.
- **Funknetze:** Anzahl der Zigbee- (ZHA oder Zigbee2MQTT), Matter- und Z-Wave-Geräte und wie viele davon offline sind; dazu ein SMLIGHT-Zigbee-Koordinator (SLZB) mit LAN-Verbindung, Modus, Chiptemperatur und Firmware-Update.
- **Server:** Prozessor, Arbeitsspeicher und Temperatur mit 24-Stunden-Verlauf (ohne Temperatursensor, etwa in einer VM, stattdessen die Systemlast), Festplatte (auch aus „belegt“ und „frei“ berechnet), Datenbank, Netzwerkdurchsatz der echten Netzwerkkarte, die Add-ons mit der meisten Last und wie lange der Server schon läuft.
- **Wall Panel:** Rechner hinter dem Panel (z. B. Raspberry Pi über Glances): CPU, RAM und Systemlast mit 24-Stunden-Verlauf, darunter Festplatte, Temperatur, Netz und Lüfterdrehzahl, genau wie der Server-Block, Laufzeit und optional ob der Bildschirm an ist. Ist das Panel eingerichtet, entfällt der Block „Add-ons nach Last“.
- **NAS (Synology):** Volumes mit Füllstand und Status, Laufwerke mit Zustand, SMART, Temperatur, defekten Sektoren und Restlebensdauer, dazu CPU, RAM, Temperatur und Netz. Probleme erscheinen auch in der Kopfzeile. Mit NAS hat die untere Reihe vier Karten.
- **Browser-Knöpfe:** „Neu laden“ lädt die Seite neu, „Cache leeren“ entfernt vorher Service Worker und Zwischenspeicher von Home Assistant (die Anmeldung bleibt). Beides wirkt nur auf dem Gerät, auf dem man tippt, also gedacht für das Panel selbst. Den kompletten Browser-Cache darf eine Webseite nicht löschen.
- **Batterien:** die leersten zuerst, gelb unter 20 %, rot unter 10 %. Ein Hausspeicher (z. B. E3DC) steht als eigene Zeile oben: Ladestand, lädt/entlädt und Notstrom-Zustand (ohne Notstrom-Sensor die Autarkie); nicht erreichbar oder Notstrom aktiv erscheint in der Kopfzeile.
- **Nicht erreichbar:** Geräte, deren Entitäten alle „nicht verfügbar“ sind, mit Funkart und seit wann; darunter Zigbee-Geräte mit schwachem Signal.
- **Zuletzt passiert:** Backups, Neustarts, Internet-Abbrüche und Ausfälle der letzten 7 Tage.

Was fehlt, blendet die Karte aus oder sagt, welche Integration dafür nötig ist.

## Was in Home Assistant eingerichtet sein sollte

Die Karte sucht die Entitäten selbst, über ihren festen internen Schlüssel; das klappt auch, wenn Home Assistant auf Deutsch eingestellt ist und die Entitäten deutsche Namen haben. Dafür braucht es diese Integrationen (*Einstellungen → Geräte & Dienste → Integration hinzufügen*):

| Bereich | Integration | Hinweis |
|---|---|---|
| Server | **System Monitor** | Entitäten *Prozessorauslastung*, *Arbeitsspeicher belegt %*, *Festplatte belegt %* (oder *belegt*/*frei*), *Prozessortemperatur*, *Last*, *Netzwerkdurchsatz* und *Letzter Systemstart* aktivieren (sind anfangs aus). |
| Backup | **Backup** (eingebaut) | Automatische Backups unter *Einstellungen → System → Backups* einrichten. |
| Internet | **Ping (ICMP)** | Mit einer öffentlichen Adresse, z. B. `1.1.1.1`: erkennt Abbrüche. |
| Internet | **Speedtest.net** | Download, Upload, Ping. |
| Add-ons | **Home Assistant Supervisor** | Bei den Add-ons *CPU %* und *Arbeitsspeicher %* aktivieren (sind anfangs aus). |
| NAS | **Synology DSM** | Laufwerks- und Volume-Sensoren sind teils anfangs aus; *Temperatur* der Laufwerke aktivieren. |
| Zigbee | **SMLIGHT SLZB** | Für Koordinatoren von SMLIGHT; wird automatisch erkannt. |
| Wall Panel | **Glances** | Auf dem Rechner des Panels `glances -w` laufen lassen und die Integration mit dessen Adresse hinzufügen. |

Batterien, Updates, Reparaturen und Geräte, die sich nicht melden, kommen ohne weitere Einrichtung.

## Einbau über HACS

1. HACS → Menü oben rechts → **Benutzerdefinierte Repositories**.
2. `https://github.com/renespeaker/ha-sysinfo-card` eintragen, Typ **Dashboard**.
3. „ha-sysinfo-card“ herunterladen und den Browser neu laden.

Ohne HACS: `dist/ha-sysinfo-card.js` nach `/config/www/` kopieren und unter Einstellungen → Dashboards → Ressourcen als `/local/ha-sysinfo-card.js` (JavaScript-Modul) eintragen.

## Ansicht anlegen

Die Karte braucht eine Ansicht vom Typ **Panel (eine Karte)**. Im einfachsten Fall reicht:

```yaml
type: panel
title: System
path: system
icon: mdi:server
cards:
  - type: custom:ha-sysinfo-card
    theme: auto
```

Alle Optionen stehen in [examples/wandpanel.yaml](examples/wandpanel.yaml):

| Option | Standard | Bedeutung |
|---|---|---|
| `theme` | `light` | `light`, `dark` oder `auto` (folgt Home Assistant) |
| `server_name` | `Home Assistant` | Name im Server-Block |
| `battery_low` / `battery_critical` | `20` / `10` | Grenzen in % für Gelb und Rot |
| `backup_max_age_hours` | `50` | Ab diesem Alter ist das Backup rot |
| `internet` | – | `name`, `plan_down`, `plan_up`; Entitäten `ping`, `download`, `upload`, `latency` nur, wenn sie nicht gefunden werden |
| `system` | – | `database` (eigener Sensor für die Datenbankgröße); `cpu`, `memory`, `disk`, `temperature`, `load`, `last_boot` nur bei Bedarf |
| `backup` | – | `last`, `last_attempted`, `next`, `state` nur bei Bedarf |
| `panel` | automatisch | `name`, `host`, `screen` (Entität an/aus), `cpu`, `memory`, `temperature`, `disk`, `uptime`, `load`, `swap`, `fan`; `panel: false` blendet den Block aus |
| `browser_buttons` | mit Panel an | Knöpfe „Neu laden“ und „Cache leeren“ unter dem Wall Panel; wirken auf den Browser, in dem man tippt. `false` blendet sie aus, `true` zeigt sie auch ohne Panel |
| `nas` / `coordinator` | automatisch | `false` blendet NAS-Karte bzw. Koordinator aus |
| `storage` | automatisch | Hausspeicher: `name`, Entitäten `soc`, `charge`, `discharge`, `power`, `autarky`, `emergency` nur bei Bedarf; `storage: false` blendet ihn aus |
| `exclude` | – | Liste von Entitäts-IDs oder Gerätenamen, `*` als Platzhalter |
| `ignore_integrations` | – | Integrationen, deren Geräte nie als „nicht erreichbar“ zählen, z. B. `[icloud, home_connect]` für Handys und Geräte, die sich im Ruhezustand abmelden |
| `signal_weak` | `40` | Zigbee-Linkqualität (0–255), unter der ein Gerät als „schwaches Signal“ erscheint |
| `height` | ganze Ansicht | Höhe der Karte |

### Datenbankgröße (optional)

Mit der Integration **SQL** und dieser Abfrage für die Standard-Datenbank (SQLite):

```sql
SELECT ROUND(page_count * page_size / 1024.0 / 1024.0, 1) AS size FROM pragma_page_count(), pragma_page_size();
```

Spalte `size`, Einheit `MB`; den Sensor dann unter `system: database:` eintragen.

## Nacht-Stufe fürs ganze Dashboard

Die Datei bringt zusätzlich eine Dimmung für **alle** Ansichten mit, auch für fremde Karten und eingebettete Seiten. Sie ist aus, bis das gerade aktive Home-Assistant-Theme den Wert `wandpanel-dimmen` hat. Antippen macht das Panel wieder hell; dieses erste Tippen schaltet nichts. Umschalten per Automation mit `frontend.set_theme`, Beispiel in [examples/nachtmodus.yaml](examples/nachtmodus.yaml).

| Theme-Wert | Standard | Bedeutung |
|---|---|---|
| `wandpanel-dimmen` | – | 0 bis 0.9: wie stark abgedunkelt wird |
| `wandpanel-wach` | `60` | Sekunden, die das Panel nach Tippen oder Klingeln hell bleibt |
| `wandpanel-wecker` | – | Entitäten mit Komma getrennt, die das Panel wecken, z. B. die Klingel |
| `wandpanel-benutzer` | – | Nur bei diesen Benutzernamen dimmen; ohne Angabe auf allen Bildschirmen ab 1000 px Breite |

Das Panel wird dabei dunkler dargestellt, die Hintergrundbeleuchtung des Bildschirms bleibt an.

## Pause, wenn niemand zu Hause ist

Solange `binary_sensor.wandpanel_pause` an ist, wird das Panel ganz schwarz und die offene Ansicht wird ausgehängt: Live-TV, Kamerabilder und Animationen enden, der Rechner hinter dem Panel kühlt ab. Antippen oder ein Wecker (`wandpanel-wecker`) holt dieselbe Ansicht für 5 Minuten zurück, ein laufendes Live-TV muss man neu starten. Ohne diesen Sensor passiert nichts.

- **Welche Geräte:** nur Linux-Rechner ab 1000 px Breite (z. B. ein Raspberry Pi), damit ein Laptop unterwegs hell bleibt. Mit `wandpanel-benutzer` im Theme zählen stattdessen nur diese Benutzer.
- **Home Assistant:** [examples/wandpanel-schonen.yaml](examples/wandpanel-schonen.yaml) enthält den Sensor („alle seit 5 Minuten weg“) und eine Mitteilung aufs Handy, wenn der Raspberry Pi 3 Minuten über 80 °C liegt.
- **Bildschirm wirklich ausschalten:** Das kann nur der Rechner selbst. Auf dem Raspberry Pi als normaler Benutzer (nicht mit `sudo`):

```bash
curl -fsSL https://raw.githubusercontent.com/renespeaker/ha-sysinfo-card/main/pi/einrichten.sh -o einrichten.sh && bash einrichten.sh
```

Das Skript fragt nach der Adresse von Home Assistant und einem langlebigen Zugangstoken (Profil → Sicherheit), am besten von einem Benutzer ohne Administratorrechte. Es richtet den Dienst `wandpanel-pause` ein und schaltet den Bildschirm zur Probe 5 Sekunden aus. Wieder entfernen: `sudo systemctl disable --now wandpanel-pause && sudo rm /etc/wandpanel-pause.env /etc/systemd/system/wandpanel-pause.service /usr/local/bin/wandpanel-pause`

## Lupe und Sprechblase in der Kopfleiste ausblenden

Auf dem Wall Panel und auf Handys blendet die Datei in allen Dashboards die Suche (Lupe) und Assist (Sprechblase) aus, auf dem Handy auch im Menü mit den drei Punkten. Reiter, Seitenleiste und „Dashboard bearbeiten“ bleiben. Einzustellen ist nichts.

- **Welche Geräte:** Linux-Rechner ab 1000 px Breite (z. B. ein Raspberry Pi), iPhones und Android-Handys. Laptop (Windows, Mac) und Tablet behalten beide Knöpfe.

## Entwickeln

```bash
npm test               # Rechenlogik
npm run build          # dist/ha-sysinfo-card.js aus src/ erzeugen
node test/preview.mjs  # docs/vorschau*.png mit ausgedachten Daten (Playwright)
```
