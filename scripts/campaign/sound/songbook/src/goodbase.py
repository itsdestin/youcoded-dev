"""THE GOOD BASE (2026-11-28): the starting point every new score begins FROM, then varies.

WHY this file: on round 11 the owner called the first 5 seconds of the 15-second "Make it mine"
cut "the most good 'base' sound i've heard yet. in sounds truly nice/hopeful and well composed",
the purple score "pretty good", and round 8's "Own everything" was "among the better ones". In
the same round, two sketches written from scratch from a written description of another artist's
style (mim B and C) were "barely music". The post-mortem (reference/README.md) found the liked
clips share one recipe, note for note; the rejected ones threw most of it away at once. So a score
no longer starts from nothing: it starts here and changes ONE or TWO things.

THE INGREDIENTS (measured from own15-r11 bars 1-3, r11-purple, round 8 film_own.py):
  key       E-flat major / C minor; chords Ebmaj9, Cm11/Cm9, Abmaj9, Bb9sus (the rich set)
  chords    one chord for the first TWO bars (home, E-flat major 9), then one per two bars
            (one a bar only at a cadence or where the picture doubles its pace); each change
            keeps a common note
  bass      the piano's own low root, ONE strike on beat 1 of each bar, held (Eb2, C2, Bb2, Ab2):
            a piano note, so every speaker hears the root
  pattern   the rocking eighths "b 2 3 2 4 2 3 2" / "b 2 3 2 4 3 2 3" from G3: the chord's second
            tone (B-flat 3 over E-flat) struck on every off-beat like a heartbeat, the third and
            fourth tones (D4, E-flat 4) alternating on the beats; every eighth of every bar struck,
            the same rhythm bar after bar; register B-flat 3 to E-flat 4
  pad       three soft notes just above the pattern and under the tune (F4 G4 B-flat 4 over E-flat),
            held long, common notes carried through changes
  touch     pattern 0.28-0.32 (soft felt), the tune about 0.08 firmer, by the same piano
  tune      enters after one or two bars of the bed alone, on a change, as the cell itself:
            B-flat 4 UP to G5, down to F5 held on beat 3, then a falling answer home
            ("Bb4/1 G5/1 F5/2 | Eb5/1 D5/1 Eb5/2"); every held note a chord tone; the tune is the
            top voice and plays about half to two-thirds of the time
  tempo     96-128 (round 8: 96; purple: 120; own15: 128)
  layers    three from the first bar to the last (bass + pattern, pad, tune); nothing enters or
            leaves; no sine, sub, thump, drum or string

    import goodbase as G
    p = G.start("my-film", 15.0, land=G.R.land_after(6, 120, "short"), vary={"tempo": 108})
    p = G.start("calm", 30.0, land=..., recipe="demo", vary={"pattern": "quarters", "register": "high"})

`vary` takes at most TWO of the dimensions in VARY; anything else is refused. Chords and tune may
be written for the film (the tune-led rules still apply); leave them out to get the base's own.
"""
import recipes as R
from motif import write

BPM = 120.0
TEMPO_RANGE = (96.0, 128.0)
CHORDS = "Ebmaj9 Ebmaj9 Cm11 Cm9 Bb9sus Ebmaj9 Abmaj9 Abmaj9 Cm9 Cm9 Bb9sus Ebmaj9"
# the two-bar rocking eighths (16 steps a bar, step 0.25: the same notes as "b 2 3 2 4 2 3 2"),
# exactly round 8's figure and own15's first bars (film_r10_mim.OLD)
PATTERNS = {
    "rock": ["b - 2 - 3 - 2 - 4 - 2 - 3 - 2 -", "b - 2 - 3 - 2 - 4 - 3 - 2 - 3 -"],
    # calmer: the same rocking on quarter notes (purple's opening bars), half the notes
    "quarters": ["b - - - 2 - - - 3 - - - 2 - - -", "b - - - 2 - - - 4 - - - 3 - - -"],
    # a little more motion: the rock with its top note reaching one tone higher every other beat
    "rock-up": ["b - 2 - 3 - 2 - 4 - 2 - 5 - 2 -", "b - 2 - 4 - 2 - 5 - 3 - 2 - 4 -"],
    # a rolling arpeggio up and back, every eighth still struck, the bass on 1
    "roll": ["b - 2 - 3 - 4 - 5 - 4 - 3 - 2 -", "b - 2 - 3 - 4 - 3 - 2 - 3 - 4 -"],
}
REGISTER = {"low": "Eb3", "base": "G3", "high": "Bb3"}
PAD = dict(pad_range=("F4", "C5"), pad_voices=(3, 2), pad_span=(3, 12), pad_under_tune=True, pad_hold_common=True)
PAD_HIGH = dict(PAD, pad_range=("Ab4", "Eb5"))
TUNE_OPEN = "Bb4/1 G5/1 F5/2 | Eb5/1 D5/1 Eb5/2"      # own15's Tokyo phrase = purple's statement opening
TUNE_CLIMB = "F5/1 G5/1 Ab5/2 | Bb5/3 G5/1"           # own15's second phrase (over Bb9sus | Ebmaj9)
TUNE_AGAIN = "Bb4/1 G5/1 F5/1 Eb5/1 | D5/1 Eb5/1 G5/2"  # purple's statement (over Cm9 | Cm9): the cell returns
FIG_TOUCH = 0.30
VARY = {
    "tempo": "a bpm in 96-128 (a lively film faster, a calm one slower)",
    "pattern": f"one of {sorted(PATTERNS)} (rock is the base)",
    "register": f"one of {sorted(REGISTER)} (where the pattern sits; base = from G3)",
    "colour": "'rich' (9ths, sus: the base) or 'plain' (triads and 7ths)",
    "density": "'fewer' (quarters in the first bars, then the rock) or 'fuller' (the pattern at touch 0.34)",
    "swing": "'straight' (the base) or 'gentle' (35 ms, his other liked pulse)",
}


def start(name, length, *, land, recipe="short", vary=None, chords=None, tune=None, odd=0, odd_at=1,
          seed=1, **kw):
    """A piece built from the good base, varied in at most two dimensions (VARY)."""
    vary = dict(vary or {})
    bad = [k for k in vary if k not in VARY]
    if bad:
        raise ValueError(f"goodbase.start: {bad} is not a dimension to vary; choose from {sorted(VARY)}")
    # WHY two at most: round 11 B changed pattern, bass, harmony rhythm, pad timbre, electronics and
    # swing at once, and C changed even more; both lost the tune, the chords and the beat together
    if len(vary) > 2:
        raise ValueError(f"goodbase.start: {len(vary)} changes ({sorted(vary)}); change ONE or TWO things from the "
                         "good base, keep the tune and the harmony clear (SONGBOOK: varying safely)")
    bpm = float(vary.get("tempo", BPM))
    if not TEMPO_RANGE[0] <= bpm <= TEMPO_RANGE[1]:
        raise ValueError(f"goodbase.start: tempo {bpm:g} is outside {TEMPO_RANGE}")
    pattern = vary.get("pattern", "rock")
    if pattern not in PATTERNS:
        raise ValueError(f"goodbase.start: pattern {pattern!r}; choose from {sorted(PATTERNS)}")
    floor = REGISTER[vary.get("register", "base")]
    owner = {"swing": vary.get("swing", "straight"), "chords": vary.get("colour", "rich")}
    touch = 0.34 if vary.get("density") == "fuller" else FIG_TOUCH
    n = _nbars(land, bpm, odd)
    if tune is None and chords is None:
        # WHY these three, at these bars: the base's own chords hold every held note (F over Cm11,
        # A-flat over Bb9sus, B-flat over Ebmaj9, G over Cm9), and the cell comes BACK at bar 9, so
        # a longer piece has a tune that returns rather than a string of new shapes
        tune = [(b, write(t, label=lb)) for b, t, lb in ((3, TUNE_OPEN, "the cell, then home"),
                (5, TUNE_CLIMB, "the climb"), (9, TUNE_AGAIN, "the cell again")) if b + 1 <= n]
    elif tune is None:
        tune = [(3, write(TUNE_OPEN, label="the cell, then home"))] if n >= 4 else []
    build = R.type_short if recipe == "short" else R.app_demo
    extra = {} if recipe == "short" else dict(ending=kw.pop("ending", "short"))
    p = build(name, length, land=land, bpm=bpm, chords=chords or _fit(CHORDS, n), tune=tune,
              seed=seed, odd=odd, odd_at=odd_at, touch=touch, logo=kw.pop("logo", "piano"), owner_over=owner,
              notes=kw.pop("notes", f"good base, varied: {vary or 'nothing'}"), **extra, **kw)
    bars = PATTERNS[pattern]
    first = PATTERNS["quarters"] if vary.get("density") == "fewer" else bars
    for s in p.sections:
        if s.label.startswith(("ending",)):
            continue
        # WHY set on the built sections (as purple and mim do): acc_figure reads Section.figure at
        # render time and the recipes take no figure argument
        s.step = 0.25
        s.fig_floor = floor
        s.figure = list(first if s.label.startswith("bed") else bars)
    # WHY on Piece.bed after the build: the bed line reads it when the piece is played
    p.bed = dict(p.bed or {}, **(PAD_HIGH if floor == REGISTER["high"] else PAD))
    return p


def _nbars(land, bpm, odd):
    """Body bars of 4 before the name (the short ending's two pick-up beats and the odd bar off)."""
    return max(1, int((land * bpm / 60.0 - 2.0 - odd) // 4))


def _fit(chords, n):
    """The base's chords cut (or repeated) to n bars."""
    names = chords.split()
    return " ".join((names * (n // len(names) + 1))[:n])
