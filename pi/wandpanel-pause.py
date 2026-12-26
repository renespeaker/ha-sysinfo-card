#!/usr/bin/env python3
"""Schaltet den Bildschirm des Wall Panels aus, solange in Home Assistant die Pause an ist.

Liest alle 3 Sekunden binary_sensor.wandpanel_pause. Tippen am Bildschirm macht ihn für
5 Minuten wieder an, eine Klingel (WECKER) ebenso. Braucht nur Python und wlopm (Wayland) oder xset (X11).
Einstellungen kommen aus der Umgebung, siehe einrichten.sh.
"""
import glob
import json
import os
import select
import subprocess
import time
import urllib.request

URL = os.environ["HA_URL"].rstrip("/")
TOKEN = os.environ["HA_TOKEN"].strip()
PAUSE = os.environ.get("PAUSE", "binary_sensor.wandpanel_pause")
WAKERS = [w.strip() for w in os.environ.get("WECKER", "").split(",") if w.strip()]
AWAKE = 300       # Sekunden an nach Tippen oder Klingeln
POLL = 3
LOST = 300        # so lange gilt der letzte Stand, wenn Home Assistant nicht antwortet
REPEAT = 60       # Schaltbefehl auffrischen, falls Oberfläche oder Bildschirm neu gestartet haben
NO_VALUE = (None, "", "unknown", "unavailable")


def ha_state(entity):
    req = urllib.request.Request(f"{URL}/api/states/{entity}", headers={"Authorization": f"Bearer {TOKEN}"})
    with urllib.request.urlopen(req, timeout=5) as r:
        return json.load(r)["state"]


def rang(before, now):
    """Klingel: neuer Zeitstempel oder „an“ zählt, Neustart und Ausschalten nicht."""
    return before not in NO_VALUE and now not in NO_VALUE and before != now and now != "off"


def want_on(pause, now, awake_until):
    return not pause or now < awake_until


def commands(on):
    """Alle passenden Wege, das erste erfolgreiche Programm gewinnt."""
    run = f"/run/user/{os.getuid()}"
    for sock in sorted(glob.glob(f"{run}/wayland-*")):
        if sock.endswith(".lock"):
            continue
        env = {**os.environ, "XDG_RUNTIME_DIR": run, "WAYLAND_DISPLAY": os.path.basename(sock)}
        yield ["wlopm", "--on" if on else "--off", "*"], env
    env = {**os.environ, "DISPLAY": os.environ.get("DISPLAY", ":0")}
    yield ["xset", "dpms", "force", "on" if on else "off"], env


def switch(on):
    for cmd, env in commands(on):
        try:
            if subprocess.run(cmd, env=env, capture_output=True, timeout=10).returncode == 0:
                return True
        except (OSError, subprocess.TimeoutExpired):
            pass
    return False


def is_input(path):
    """Der HDMI-Anschluss ist auch ein „Eingabegerät“ und meldet sich beim Ausschalten selbst."""
    try:
        with open(f"/sys/class/input/{os.path.basename(path)}/device/name", encoding="utf-8") as f:
            return "hdmi" not in f.read().lower()
    except OSError:
        return True


class Touch:
    """Merkt jede Berührung, auch wenn der Bildschirm aus ist (liest /dev/input direkt)."""

    def __init__(self):
        self.fds = {}

    def refresh(self):
        for path in glob.glob("/dev/input/event*"):
            if path not in self.fds and is_input(path):
                try:
                    self.fds[path] = os.open(path, os.O_RDONLY | os.O_NONBLOCK)
                except OSError:
                    pass

    def wait(self, seconds):
        """Wartet höchstens so lange; True, sobald jemand tippt."""
        if not self.fds:
            time.sleep(seconds)
            return False
        ready, _, _ = select.select(list(self.fds.values()), [], [], seconds)
        hit = False
        for path, fd in list(self.fds.items()):
            if fd not in ready:
                continue
            try:
                while os.read(fd, 4096):
                    hit = True
            except BlockingIOError:
                pass
            except OSError:  # Gerät abgezogen
                os.close(fd)
                del self.fds[path]
        return hit


def main():
    touch = Touch()
    pause, seen, last_ok, awake_until = False, {}, time.monotonic(), 0.0
    shown, switched, next_poll, failed = None, 0.0, 0.0, False
    while True:
        touch.refresh()
        # Dauerhaftes Tippen soll nicht dauernd nachfragen: Berührung und Abfrage laufen getrennt
        if touch.wait(max(0.05, min(POLL, next_poll - time.monotonic()))):
            awake_until = time.monotonic() + AWAKE
        now = time.monotonic()
        if now >= next_poll:
            next_poll = now + POLL
            try:
                pause = ha_state(PAUSE) == "on"
                for w in WAKERS:
                    state = ha_state(w)
                    if rang(seen.get(w), state):
                        awake_until = now + AWAKE
                    seen[w] = state
                last_ok, failed = now, False
            except (OSError, ValueError, KeyError) as e:
                if not failed:
                    print(f"Home Assistant antwortet nicht: {e}", flush=True)
                failed = True
                if now - last_ok > LOST:
                    pause = False
        on = want_on(pause, now, awake_until)
        if on != shown or (not on and now - switched > REPEAT):
            ok = switch(on)
            if on != shown:
                print(f"Bildschirm {'an' if on else 'aus'}{'' if ok else ' – Schalten fehlgeschlagen'}", flush=True)
            shown, switched = (on if ok else None), now
            if not ok:
                time.sleep(5)


if __name__ == "__main__":
    main()
