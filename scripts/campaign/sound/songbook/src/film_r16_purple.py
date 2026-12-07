"""Round 16, film "purple" rebuilt (2026-12-07): the approved purple score, written to a new picture.

THE PICTURE (scripts/campaign/film/src/round2/take4x.tsx, cue table take4x-cues.json): paint chips. "pick one."
and three chips land (Claude orange, ChatGPT green, Gemini blue); "or don't." and a purple youcoded chip lands on
them and opens into the real app; "purple is the new orange / green / blue" as each colour drops in under the app's
model picker; six more AI names flick past an eighth note apart; "purple is the new everything." as they fold into
one palette; "even purple is optional." as the app wears four real themes; the end card and the name.

WHAT IS KEPT (he liked the purple music's character: r11 "pretty good", "build is right"): 120 bpm, the straight
chord-following pulse, r11's pad, the chord vocabulary, r10/r13's phrases (the RUN's two bars), the piano-only logo
in the same hands (R10.LOGO_TOUCH, ENDING_SOFT, LAND_CHORD). GOOD-BASE RULES (SONGBOOK Rule 0): one dimension varied,
DENSITY (the figure builds from quarters to the rocking eighths), plus TUNE PLACEMENT: the tune is written from this
picture's events instead of r13's colour-every-beat schedule.

BAR BY BAR (bar = 2 s; the picture moves 0.133 s before each note):
  1  Ebmaj9         the cell's three notes ON the three chips (beats 2, 3, 4): r Bb4 G5 F5. The brand tune IS
                    the three companies arriving.
  2  [Cm9 Abmaj9]   the cell's answer Eb5 D5 Eb5: home lands as the purple chip lands (2.0), held while it opens.
  3  Bb9sus         Bb5 on "orange" (4.0), F5, Ab5 on "green" (5.5): all three in Bb9sus.
  4  [Abmaj9 Ebmaj9] Ab5 tied over the bar line (in Abmaj9), G5 on "blue" (7.0), held (in Ebmaj9).
  5  [Fm9 Bb9sus]   r13's RUN bar 1 in quarters under the names flicking past (picture every eighth from 8.5).
  6  [Abmaj9 Cm11]  r13's RUN last bar: C6 on "everything." (10.0), the peak, falling to E-flat.
  7  [Fm9 Bb9sus]   no tune: the figure thins while the app changes its look each beat; the cadence into the name.
  8  the ending: the 2-beat breath and the logo's you-co-ded, the name at 15.0, ringing to 17.6.
SAFETY: the background never changes colour; the fastest picture rate is every eighth on the small app window
and chips (not full-frame).
Measured, never heard: `render.sh --notes r16-purple`, `render.sh r16-purple`.
"""
import mix as _mix
import score as _score
import recipes as R
from films import Film
from motif import write

# WHY reuse r10/r11: the approved logo hands, pad and phrases come from there; a copy could drift
import film_r10_purple as R10
import film_r11_purple as R11

NAME = "r16-purple"
BPM = R11.BPM                                         # 120
LENGTH = 17.6
BARS = 7
CHORDS = "Ebmaj9 [Cm9 Abmaj9] Bb9sus [Abmaj9 Ebmaj9] [Fm9 Bb9sus] [Abmaj9 Cm11] [Fm9 Bb9sus]"
TUNE = [
    (1, "r/1 Bb4/1 G5/1 F5/1 | Eb5/1 D5/1 Eb5/2"),     # the cell on the chips, its answer on the purple chip
    (3, "Bb5/2 F5/1 Ab5/1 | ~/2 G5/2"),                 # orange, green (Ab5), blue (G5)
    (5, "C6/1 Ab5/1 Bb5/1 F5/1 | C6/1 Bb5/1 G5/1 Eb5/1"),  # r13's RUN under the flicking names and "everything."
]
FIGURE = ["b - 2 - 3 - 2 -",      # 1 quarters: the chips land on the tune
          "b - 2 - 3 - 2 -",      # 2 the chip opens
          "b - 2 - 3 2 - 3",      # 3 filling in
          "b 2 3 2 4 2 3 2",      # 4 the base's rocking eighths
          "b 2 3 2 4 2 3 2",      # 5 the names
          "b 2 3 2 4 3 2 3",      # 6 the peak
          "b - 2 - 3 2 - 3"]      # 7 thinner: the looks, then the breath
CHANGES = [(1, "brightness", 0.8), (4, "brightness", 1.2), (6, "peak")]
PEAK = 10.0


def _piece():
    land = R.land_after(BARS, BPM, "short")
    tune = [(b, write(s, label=f"r16 bar {b}")) for b, s in TUNE]
    with R10._no_mutation():
        p = R.app_demo(
            NAME, LENGTH, land=land, bpm=BPM, seed=10, subtle=True, ending="short",
            chords=CHORDS, tune=tune, peak=PEAK, lift=(3, 2.5),
            logo="piano", owner_over=dict(swing="straight"), changes=CHANGES,
            notes="round 16 purple: the approved r11/r13 purple score written to the paint-chip picture")
    for sec in p.sections:
        if sec.label.startswith("settle"):
            # WHY (as r10-r14): the recipe's 1 dB settle would fall ON the busiest bar
            sec.level_db = max(sec.level_db or 0.0, 2.5)
            sec.label = sec.label.replace("settle", "peak (held at the lift)")
        lab = sec.label
        if "(bars " in lab:
            # WHY slice by the section's first bar (as r13/r14): Section.figure is cycled per section
            a = int(lab.split("(bars ")[1].split("-")[0].split(")")[0])
            sec.figure = FIGURE[a - 1:a - 1 + sec.bars]
    p.bed = dict(p.bed or {}, **R11.PAD)
    return p


PIECE = _piece()
FILM = Film(NAME, PIECE, copy_to=None)


# THE LOGO IN THE SAME HANDS (as r10-r14), for this piece only; its own guard attribute so the earlier wrappers
# (which match their own names) and this one never skip each other.
def _mine(piece):
    return str(getattr(piece, "name", "")) == NAME


if not getattr(_score.Band.piano, "_purple16_logo", False):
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
    _piano._purple16_logo = True
    _score.Band.piano = _piano

    _orig_gains = _mix.bus_gains

    def _gains(src, piece):
        g = _orig_gains(src, piece)
        if _mine(piece) and "lead" in g and "piano" in g:
            g["lead"] = g["piano"]
        return g
    _mix.bus_gains = _gains
