"""Round 14, film "purple" (2026-12-01): three cuts of the approved purple score, one per picture idea.

HIS ROUND-13 ANSWER (films-13 deck, PURPLE-1): "create 3 unique variants of this add that approach
the styling/design in more interesting/unique ways ... ways that we can make this message feel more
impactful/sticky". Three different pictures (round2/take4v1.tsx, take4v2.tsx, take4v3.tsx), so each
gets its own cut of the score he called "pretty good" (r11) and heard re-cut in r13. Nothing new
is invented: the same 120 bpm straight chord-following pulse, the same pad (R11.PAD), the same
chord vocabulary, the same written phrases (r10/r11 BRIDGE, RUN, ANSWER; the you-co-ded cell) and the
same piano-only logo in the same hands. What differs between the three is only how many bars, which
phrase sits where, and how fast the figure fills in, each written from its picture.

GOOD-BASE RULES (SONGBOOK Rule 0): r11/r13 purple is the good base with ONE dimension varied
(density: the figure builds from quarters to the base's rocking eighths). Each cut keeps that one
change and varies at most one more thing:
  v1 "the wheel"   (12 s): LENGTH. Four bars instead of five: one bar of orange, the bridge's
                   first bar, then the run. The picture is a spinning wheel of apps, so it gets
                   the quickest build.
  v2 "the pull-back" (14 s): DENSITY held back. One continuous, slow camera move: the figure
                   stays in quarters longer (it reaches eighths only in bar 5), one chord a bar
                   while the picture changes a bar at a time, and the tune is r11's ANSWER then
                   the BRIDGE (half notes): no fast run. The calmest of the three.
  v3 "three into one" (14 s): TUNE PLACEMENT. Bar 1 is the sentence alone over the bare pulse;
                   in bar 2 three real apps arrive one per beat ON the three notes of the
                   you-co-ded cell (B-flat 4, G5, F5), so the brand tune IS the three apps; bar 3
                   the cell's answer half while they hold; then the three become one and r13's
                   run plays under the colours.
SAFETY (his task note): never more than 3 full-frame colour changes a second. The fastest picture
rate in all three is every beat (2 a second at 120 bpm).
Measured, never heard: `render.sh --notes r14-purple-v1` (v2, v3), `render.sh r14-purple-v1`.
"""
import mix as _mix
import score as _score
import recipes as R
from films import Film
from motif import write

# WHY reuse r10/r11: the approved logo hands, pad and phrases come from there; a copy could drift
import film_r10_purple as R10
import film_r11_purple as R11

BPM = R11.BPM                                         # 120, his pick "a"
CELL = "Bb4/1 G5/1 F5/2 | Eb5/1 D5/1 Eb5/2"           # the you-co-ded cell (SONGBOOK Rule 0)
RUN = "C6/1 Ab5/1 Bb5/1 F5/1 | C6/1 Bb5/1 G5/1 Eb5/1"  # r13's run (r10/r11 RUN bars 1 and 3)

# Each cut: LENGTH, RATE (picture changes per bar, for schedule()), CHORDS (one name per bar,
# [x y] for two), TUNE [(bar, phrase)], FIGURE (one shape per bar, tokens as r11), CHANGES, LIFT.
CUTS = {
    "v1": dict(
        length=12.0,
        # bar 1 orange alone; bar 2 green, blue; bars 3-4 a colour every beat
        rate=[1, 2, 4, 4],
        # WHY: r13's bars 1, 3, 4, 5 (its bar 2 [Cm9 Abmaj9] cut with the bridge's second bar);
        # [Ebmaj9 Bb9sus] holds the bridge's Bb5 and Ab5
        chords="Ebmaj9 [Ebmaj9 Bb9sus] [Fm9 Bb9sus] [Abmaj9 Cm11]",
        tune=[(2, "Bb5/2 Ab5/2"), (3, RUN)],
        figure=["b - 2 - 3 - 2 -", "b - 2 - 3 2 - 3", "b 2 3 2 4 2 3 2", "b 2 3 2 4 3 2 3"],
        changes=[(1, "brightness", 0.8), (3, "brightness", 1.2), (4, "peak")],
        lift=(2, 2.5)),
    "v2": dict(
        length=14.0,
        # orange, green, blue a bar each (the camera close on the model name), then every 2 beats
        rate=[1, 1, 1, 2, 2],
        # WHY one chord a bar in bars 1-3: the picture changes once a bar there (r11 bars 7-8 did the
        # same). ANSWER's held F5 sits in Bb9sus, its held G5 in Ebmaj9 (r10's own placement);
        # the BRIDGE over r13's bridge chords
        chords="Ebmaj9 Bb9sus Ebmaj9 [Cm9 Abmaj9] [Ebmaj9 Bb9sus]",
        tune=[(2, R10.ANSWER), (4, R10.BRIDGE)],
        # WHY quarters for three bars: one slow continuous camera move; the figure reaches the
        # base's eighths only when the wall of apps appears (bar 5)
        figure=["b - 2 - 3 - 2 -", "b - 2 - 4 - 3 -", "b - 2 - 3 - 2 -", "b - 2 - 3 2 - 3",
                "b 2 3 2 4 2 3 2"],
        changes=[(1, "brightness", 0.8), (4, "brightness", 1.1), (5, "peak")],
        lift=(2, 2.0)),
    "v3": dict(
        length=14.0,
        # bar 1 the sentence alone; bar 2 three apps on beats 1, 2, 3; bar 3 the merge and one
        # change; bars 4-5 a colour every beat
        rate=[0, 3, 2, 4, 4],
        # WHY: the cell's B-flat 4 / G5 / F5 all sit in Ebmaj9 (bar 2); its answer half (Eb5 D5 Eb5)
        # in [Cm9 Abmaj9]; the run on r13's own [Fm9 Bb9sus] [Abmaj9 Cm11]
        chords="Ebmaj9 Ebmaj9 [Cm9 Abmaj9] [Fm9 Bb9sus] [Abmaj9 Cm11]",
        tune=[(2, CELL), (4, RUN)],
        # WHY bar 2 on the off-eighths only: the cell's three notes take beats 1, 2 and 3 (the
        # three apps), the figure answers between them so the tune is clearly on top (r11 bars 3-4)
        figure=["b - 2 - 3 - 2 -", "b - - 2 - - - 3", "b - 2 - 4 3 - 2", "b 2 3 2 4 2 3 2",
                "b 2 3 2 4 3 2 3"],
        changes=[(1, "brightness", 0.8), (4, "brightness", 1.2), (5, "peak")],
        lift=(3, 2.5)),
}


def _piece(key):
    c = CUTS[key]
    bars = len(c["rate"])
    land = R.land_after(bars, BPM, "short")
    tune = [(b, write(s, label=f"{key} bar {b}")) for b, s in c["tune"]]
    with R10._no_mutation():
        p = R.app_demo(
            f"r14-purple-{key}", c["length"], land=land, bpm=BPM, seed=10, subtle=True, ending="short",
            chords=c["chords"], tune=tune,
            peak=round((bars - 1) * 4 * 60.0 / BPM, 3), lift=c["lift"],
            logo="piano", owner_over=dict(swing="straight"),
            changes=c["changes"],
            notes=f"round 14 purple {key}: the approved r11/r13 purple score cut for its own picture")
    for sec in p.sections:
        if sec.label.startswith("settle"):
            # WHY (as r10/r11/r13): the recipe's 1 dB settle would fall ON the busiest bar
            sec.level_db = max(sec.level_db or 0.0, 2.5)
            sec.label = sec.label.replace("settle", "peak (held at the lift)")
        lab = sec.label
        if "(bars " in lab:
            # WHY slice by the section's first bar (as r13): Section.figure is cycled per section
            a = int(lab.split("(bars ")[1].split("-")[0].split(")")[0])
            sec.figure = c["figure"][a - 1:a - 1 + sec.bars]
    p.bed = dict(p.bed or {}, **R11.PAD)
    return p


PIECES = {k: _piece(k) for k in CUTS}
FILMS = [Film(p.name, p, copy_to=None) for p in PIECES.values()]


# THE LOGO IN THE SAME HANDS (as r10/r11/r13), for these pieces only; its own guard attribute so the
# earlier wrappers (which match their own names) and this one never skip each other.
def _mine(piece):
    return str(getattr(piece, "name", "")).startswith("r14-purple")


if not getattr(_score.Band.piano, "_purple14_logo", False):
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
    _piano._purple14_logo = True
    _score.Band.piano = _piano

    _orig_gains = _mix.bus_gains

    def _gains(src, piece):
        g = _orig_gains(src, piece)
        if _mine(piece) and "lead" in g and "piano" in g:
            g["lead"] = g["piano"]
        return g
    _mix.bus_gains = _gains


def schedule(key):
    """The music times of the picture's changes for one cut: [seconds], then the name."""
    bar = 4 * 60.0 / BPM
    ev = []
    for i, r in enumerate(CUTS[key]["rate"]):
        for j in range(int(r)):
            ev.append(round(i * bar + j * bar / (4 if key == "v3" and i == 1 else r), 4))
    return ev + [PIECES[key].land]


if __name__ == "__main__":
    for k in CUTS:
        print(k, schedule(k))
