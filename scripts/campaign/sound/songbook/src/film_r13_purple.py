"""Round 13, film "purple" (2026-11-30): the approved round-11 purple score, re-cut to 14 s.

HIS ROUND-12 VERDICT on the 30 s film: "i think this whole thing can be significnatly sped up and
shortended. i also think the visuals here can be much more interesting/engaging". He liked the
music's character and its build (film_r11_purple.py), so this is that score cut down, not a new
piece: the same 120 bpm, the same straight chord-following pulse, the same pad (three notes above
the figure, held common notes), the same chords and the same tune phrases, the same piano-only logo
in the same hands. Two films use it (take4 "tight" and take4b "bolder"): both are 14 s, so one cut
serves both and the two alternatives differ only in the picture.

GOOD-BASE RULES (SONGBOOK Rule 0): r11 purple is the good base with ONE dimension varied, density
(the figure builds from quarters to the base's rocking eighths `b 2 3 2 4 2 3 2`); this cut keeps
exactly that. Nothing new is added; the cut removes bars.

THE CUT, bar by bar (bar = 2 s), against r11's 13 bars:
  r11 bars 1-6  (colours every 2 bars, the statement)       -> gone: the long holds he wanted cut
  r11 bars 7-8  (every bar, the answer)                      -> one bar: bar 1, the sentence read once
  r11 bars 9-10 (every 2 beats, the bridge)                  -> bars 2-3, unchanged
  r11 bars 11-13 (every beat / every eighth, the run)        -> bars 4-5, every beat (see SAFETY)
then the same 2-beat breath and the name at 11.0 s, ringing to 14.0 s.
SAFETY (his task note): never more than 3 full-frame colour changes a second. r11's last bar changed
every eighth (4 a second at 120 bpm), so the fastest picture rate here is every beat (2 a second);
the speed-up is carried by the harmony (two chords a bar from bar 2), the run in quarters and the
lift, as before.
THE TUNE: bar 1 is bed alone (the build starts from the bare pulse, and the sentence is read once);
the bridge (half notes, one per colour change) in bars 2-3; the run's first and last bars (quarters,
a note on every colour change) in bars 4-5, its last note E-flat a step above the logo's B-flat.
r11's middle run bar was the one written over [Ebmaj9 Cm9]; dropping it keeps the chord order
[Fm9 Bb9sus] -> [Abmaj9 Cm11] that r11 already ended on, so the run still lands into the logo.
Measured, never heard: `render.sh --notes r13-purple`, `render.sh r13-purple`.
"""
import mix as _mix
import score as _score
import recipes as R
from films import Film
from motif import write

# WHY reuse round 10's logo constants: the approved logo hands (LOGO_TOUCH, ENDING_SOFT, LAND_CHORD)
# come from there, as in r11; a copy could drift from what he approved
import film_r10_purple as R10
import film_r11_purple as R11

NAME = "r13-purple"
BPM = R11.BPM                                  # 120, his pick "a"
LENGTH = 14.0
# Colour changes per bar (the picture is written from this, as in r10/r11)
RATE = [1, 2, 2, 4, 4]
# r11's last five chord bars, unchanged except that r11's [Ebmaj9 Cm9] run bar is cut (see above).
# WHY Ebmaj9 alone in bar 1: one colour, one chord, as r11 bars 1-8 (one chord while the picture holds)
CHORDS = "Ebmaj9 [Cm9 Abmaj9] [Ebmaj9 Bb9sus] [Fm9 Bb9sus] [Abmaj9 Cm11]"
BRIDGE = R10.BRIDGE                                         # "Bb5/2 Ab5/2 | G5/2 Bb5/2"
RUN = "C6/1 Ab5/1 Bb5/1 F5/1 | C6/1 Bb5/1 G5/1 Eb5/1"       # r10/r11 RUN, bars 1 and 3
TUNE = [(2, write(BRIDGE, label="bridge")), (4, write(RUN, label="the run"))]
# THE FIGURE: r11's build compressed: quarters while one colour holds (bar 1), filling in under the
# bridge (r11 bars 5-6 shapes), the base's even eighths from the every-beat bars. Tokens as r11.
FIGURE = ["b - 2 - 3 - 2 -",      # 1  the pulse alone, the sentence read
          "b - 2 - 3 2 - 3",      # 2  bridge: the figure fills in
          "b - 2 - 4 3 - 2",      # 3
          "b 2 3 2 4 2 3 2",      # 4  every beat: the good base's rocking eighths
          "b 2 3 2 4 3 2 3"]      # 5
# The pad's colour: r11 opened it in two steps on the picture's turns; under 20 s the change plan
# allows one change, so one step, on the bar where the colours start changing every beat.
CHANGES = [(1, "brightness", 0.8), (4, "brightness", 1.2), (5, "peak")]


def _piece():
    bars = len(RATE)
    land = R.land_after(bars, BPM, "short")
    with R10._no_mutation():
        p = R.app_demo(
            NAME, LENGTH, land=land, bpm=BPM, seed=10, subtle=True, ending="short",
            chords=CHORDS, tune=TUNE,
            # WHY lift over bars 2-5: r11 lifted 2.5 dB from where the colours first change every
            # 2 beats to the last bar; here that is bar 2
            peak=round((bars - 1) * 4 * 60.0 / BPM, 3), lift=(3, 2.5),
            logo="piano", owner_over=dict(swing="straight"),
            changes=CHANGES,
            notes="round 13 purple: r11 purple re-cut to 14 s (5 bars + breath + name); same tempo, "
                  "pulse, pad, chords, bridge and run; fastest colour rate every beat (flash safety)")
    spb = 60.0 / BPM
    for sec in p.sections:
        if sec.label.startswith("settle"):
            # WHY (as r10/r11): the recipe's 1 dB settle would fall ON the busiest bar
            sec.level_db = max(sec.level_db or 0.0, 2.5)
            sec.label = sec.label.replace("settle", "peak (held at the lift)")
        # WHY each section takes its own bars of the build (Section.figure is cycled per section):
        # the sections are cut at the lift and the settle, so slice FIGURE by the section's first bar
        lab = sec.label
        if "(bars " in lab:
            a = int(lab.split("(bars ")[1].split("-")[0])
            sec.figure = FIGURE[a - 1:a - 1 + sec.bars]
    p.bed = dict(p.bed or {}, **R11.PAD)
    return p


PIECE = _piece()
FILM = Film(NAME, PIECE, copy_to=None)


# THE LOGO IN THE SAME HANDS (as r10/r11), for this piece's name only; its own guard attribute so the
# r10/r11 wrappers (which match their own names) and this one never skip each other.
def _mine(piece):
    return str(getattr(piece, "name", "")).startswith(NAME)


if not getattr(_score.Band.piano, "_purple13_logo", False):
    _orig_piano = _score.Band.piano

    def _piano(self, bus, beat, m, beats, vel, tone=0.0, pedal=False, p=0.0, jit=5.0, role="", canon=None, **kw):
        if _mine(self.piece):
            if (canon or ("",))[0] == "logo":
                vel = vel * R10.LOGO_TOUCH
            else:
                ep = (getattr(self, "plans", None) or [None])[-1]
                if ep is not None and bus == "piano" and ep.beat0 - 1e-6 <= beat < ep.beat0 + ep.blen - 1e-6:
                    vel = vel * R10.ENDING_SOFT
                elif ep is not None and bus == "piano" and beat >= ep.beat0 + ep.blen - 1e-6:
                    vel = vel * R10.LAND_CHORD
        return _orig_piano(self, bus, beat, m, beats, vel, tone, pedal, p, jit, role, canon, **kw)
    _piano._purple13_logo = True
    _score.Band.piano = _piano

    _orig_gains = _mix.bus_gains

    def _gains(src, piece):
        g = _orig_gains(src, piece)
        if _mine(piece) and "lead" in g and "piano" in g:
            g["lead"] = g["piano"]
        return g
    _mix.bus_gains = _gains


def schedule():
    """The music times of the picture's changes: [seconds], then the name (for take4-r13-cues.json)."""
    bar = 4 * 60.0 / BPM
    ev = []
    for i, r in enumerate(RATE):
        for j in range(int(r)):
            ev.append(round(i * bar + j * bar / r, 4))
    return ev + [PIECE.land]


if __name__ == "__main__":
    print(schedule())
