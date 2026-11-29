#!/usr/bin/env python3
"""Run a command while the desktop is kept awake and its screen unlocked.

Usage: hold-awake.py <command> [args...]   (exit status is the command's)

WHY (2026-11-28, first desktop run): `systemd-inhibit` from an SSH login is refused ("requires interactive
authentication") because logind only lets the local, active session block sleep without a password, and
`kde-inhibit` from SSH registers nothing. Asking the desktop's own power manager over the session bus
works, and the hold lasts exactly as long as this process keeps its bus connection, so it is released
automatically even if the run crashes. KDE applies the hold about 5 s after it is asked (checked with HasInhibit). The screen-saver hold matters too: a locked or blanked screen stops
presenting frames and would ruin the frame measurements.
"""
import subprocess
import sys

holds = []
try:
    import dbus  # python-dbus; present on KDE desktops

    bus = dbus.SessionBus()
    for name, path, iface in (
        ('org.freedesktop.PowerManagement', '/org/freedesktop/PowerManagement/Inhibit', 'org.freedesktop.PowerManagement.Inhibit'),
        ('org.freedesktop.ScreenSaver', '/ScreenSaver', 'org.freedesktop.ScreenSaver'),
    ):
        try:
            dbus.Interface(bus.get_object(name, path), iface).Inhibit('perf-lab', 'realistic performance test')
            holds.append(name.rsplit('.', 1)[-1])
        except dbus.DBusException as error:
            print(f'hold-awake: could not hold {name}: {error.get_dbus_name()}', file=sys.stderr)
except Exception as error:  # no python-dbus or no session bus: run anyway, and say so
    print(f'hold-awake: no session bus hold ({error.__class__.__name__}); the desktop may sleep', file=sys.stderr)

print(f'hold-awake: holding {", ".join(holds) or "nothing"}', file=sys.stderr)
sys.exit(subprocess.call(sys.argv[1:]))
