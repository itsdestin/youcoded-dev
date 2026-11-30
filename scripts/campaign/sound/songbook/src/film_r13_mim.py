"""Round 13, "Make it mine": the WHOLE 60-second score in the style of round 12's sketch D, the one he
took forward (campaign-music-12 answers, MIM-1: "d").

Measured, never heard: nobody here can listen.

WHAT D IS (src/film_r12_mim.py, key "d"): the good base (goodbase.py) changed in two dimensions only,
tempo 128 (the picture's own grid: every scene cut on a bar line) and the "roll" pattern (the chord
rolled up and back on every half-beat), with the base's chords (one per two bars) and its returning
tune. D was already written as a 60 s piece; he heard 15 s of it (39.375-54.375).

WHAT THIS ROUND ADDS (the task: "stay varied and interesting without ever getting busy: shape the
minute ... by small changes only, the tune returning but not in every bar"; his old complaints about
this film: layers clash, notes mush together, compressed / poor sound; the diagnosis: low-middle mud,
too little 1-5 kHz, a level that never moves). The vary stays exactly D's two dimensions; the shape
comes from the toolkit's per-section tools (figure per bar, Section.shape, the change plan), the
same tools round 10 used for its rise:

  1. THE OPENING (bars 1-2, the plain app): the roll's own notes on quarter notes (the base's
     "fewer" opening, one note a beat), so the film starts calm and the roll arrives one bar
     before Golden Sunbreak and the tune. A level 1.5 dB under the body, rising by bar 5.
  2. THE MONEY CHAT (bar 17, 30.0 s, the film's last and busiest conversation): the same hands a
     touch firmer (+0.6 dB), nothing added.
  3. THE BREATH BEFORE THE PAYOFF (bars 22-23, the bills): the tune rests (in D it played every bar
     from 22 to 29), the pattern narrows to the base's rocking eighths (every eighth still struck),
     the level dips 1 dB; then the email (bar 24) climbs into the payoff (bar 26) with D's lift.
  4. THE PAYOFF AND THE NAME: D's lift and peak kept; the settle eases from line one into the quiet
     logo (the tune, the name at 56.25). Fresh review: the name is now played as in the approved
     15-second cut (film_r11_own15), not by the toolkit's louder separate logo voice (see _play_name).

THE TUNE: D's phrases in D's places, except: the bills cell (bar 22) is moved two bars EARLIER to
the money chat's "chat" cut as the falling answer (bar 20, over A-flat major 9, the same answer
that comes home on the money page at bar 28), so the tune now RETURNS rather than running bar after
bar into the payoff: the cell, the climb, the cell over C minor, the climb, the answer, (rest), the
climb, the cell on the payoff, the answer home. Never more than two bars without it.

    render.sh --notes r13-mim
    SONGBOOK_NO_COPY=1 render.sh r13-mim
    render.sh --py film_r13_mim.py deliver
"""
import os as _os
import subprocess

import blocks as B
import film_r10_mim as R10
import film_r11_own15 as R11O
import film_r12_mim as R12
import goodbase as G
import tune as T
from dsp import note
from films import Film
from motif import write

LAG = R10.LAG                                      # the music 0.15 s after the picture (his A1 pick)
PICTURE_FILE = R10.PICTURE_FILE                    # the approved take2 re-cut (every cut on a bar line)
DELIVER = "/home/destin/Documents/youcoded-campaign/round13/films"
VARY = {"tempo": 128, "pattern": "roll"}           # exactly D's two changes from the good base

# D's tune with one move (see the docstring): no cell on the bills; the answer on the money chat
TUNE = [(4, write(R12.CELL, label="Sunbreak: the cell")),
        (8, write(R12.CLIMB, label="Devil's Garden: the climb")),
        (12, write(R12.AGAIN, label="home page: the cell over C minor")),
        (16, write(R12.CLIMB, label="into the money chat: the climb")),
        # WHY here: bar 20 is the money chat's second chat cut (35.625 s), over A-flat major 9, the
        # chord the answer was written for (G, E-flat, C held: all its tones)
        (20, write(R12.ANSWER, label="money chat: the answer")),
        (24, write(R12.CLIMB, label="the email: the climb")),
        (26, write(R12.CELL, label="the payoff: the cell")),
        (28, write(R12.ANSWER, label="money page: the answer home"))]

ROLL = G.PATTERNS["roll"]
OPEN = ["b - - - 2 - - - 3 - - - 4 - - -", "b - - - 2 - - - 3 - - - 2 - - -"]
# WHY these quarter notes (not goodbase "quarters"): the roll's own first notes, one a beat, so the
# roll that follows grows out of them; the bass still on beat 1
ROCK = G.PATTERNS["rock"]                          # the base's rocking eighths, a narrower span


def _bed_figure(nbars):
    """Bars 1-23 (the bed section), one token bar each: the opening, the roll, the breath."""
    out = []
    for i in range(nbars):
        g = i + 1                                   # global bar
        if g <= 2:
            out.append(OPEN[i % 2])
        elif g >= 22:
            out.append(ROCK[i % 2])
        else:
            out.append(ROLL[i % 2])
    return out


# THE SHAPES (touch multipliers on every piano note; ~10 x (f - 1) dB; blocks.SHAPES). In beats from
# each section's start. WHY each one: see the docstring. The crossover trick at a section start (the
# toolkit returns a section's shape to 1.0 over the beat after it ends and the curves multiply):
# each following shape starts at 1.0 and reaches its value one beat in.
SHAPE_BED = [(0.0, 0.85), (8.0, 0.85), (16.0, 1.0), (60.0, 1.0), (64.0, 1.06), (84.0, 1.06),
             (84.0, 0.92), (92.0, 0.92)]
SHAPE_LIFT = [(0.0, 1.0), (1.0, 0.94), (8.0, 1.12), (16.0, 1.12)]
SHAPE_SETTLE = [(0.0, 1.0), (1.0, 1.12), (8.0, 0.96)]
# the pad's filter with the rise (as round 10: at most x1.12, well under where it would own 2-6 kHz)
PAD_CURVE = [(24, "brightness", 1.06), (25, "brightness", 1.06), (28, "brightness", 1.0 / 1.12)]


# WHY the tune a little firmer than the v4 default (0.18): his complaint on this film was layers that
# "fight for attention"; the songbook's order is the tune about 3 dB over the bed (liked ~+5), and D read
# +2.3 to +2.4 dB. Measured over the whole film (2026-11-30): 0.26 reads +3.6 dB, and it also lowers the
# 150-500 Hz share 56 -> 54 % and the pad's share of 2-6 kHz 46 -> 41 % (the piano carries more of the
# presence band). Tested and NOT kept: the pad a register higher (Ab4-Eb5: mud 49 % but the pad sounded
# above the tune 8 times and owned 56 % of 2-6 kHz) and a pad from G4 (mud 53 %, but E-flat's pad lost its
# third note). One shared piano; nothing about its sound changes.
SOUND = {"tune_lift": 0.26}


# THE NAME (fresh review, 2026-11-30). WHY: the toolkit's own short-ending logo plays the cell on a
# separate "lead" voice and lands the F5 at touch 0.64 over a tune at 0.42-0.48; measured on the
# delivered film, the name was the loudest moment of the minute, about 6 dB over the bars before it
# (400 ms windows: -14.5 -> -8.4 LUFS), where the liked endings rise 2-4 dB (own15-final, Own
# everything). Its held pick-up chord also put A-flat 3 under the logo's G5 (the major-seventh rub
# round 11 removed from own15). D's ending was never heard (his 15 s stopped at 54.4 s). So this film
# ends exactly as the approved 15-second cut of the same film does (film_r11_own15: the cell on the
# tune's own piano and tone, the pick-up voiced E-flat over B-flat with G3, the landing chord at the
# bass's touch), with the touches scaled to this film: the payoff's tune plays 0.45-0.48, the money
# page 0.42-0.44, so the name sits just under them, as own15's (0.30-0.34 under a 0.38 payoff).
LOGO_TOUCH = (0.36, 0.37, 0.41)
LAND_CHORD = (("Eb2", 0.29), ("Bb2", 0.25), ("G3", 0.24))      # the bass plays 0.28-0.30 here
PICKUP = {"Bb1": ("Bb1", 0.28), "Eb3": ("Eb3", 0.25), "Ab3": ("G3", 0.25)}
# WHY -4.3 dB: in v4 ("fixed" bus gains) the lead bus sits 4.33 dB over the piano bus at the same touch
# (mix.TARGET/REF/CAL: lead -2.56 dB, piano -6.89 dB, computed 2026-11-30); with the woven tune the lead
# bus holds only the name, and that surplus is most of why the old logo jumped ~6 dB
LEAD_TRIM = -4.33


def _play_name(band, plans, piece):
    """film_r11_own15._play_name with this film's touches (see LOGO_TOUCH)."""
    ep = plans[-1]
    land = ep.beat0 + ep.blen
    t_land = band.sec(land)
    tail = piece.length - t_land
    bpm_end = ep.tm.bpm_at(land)
    hand = float(getattr(piece, "touch", 1.0) or 1.0)
    tone = -0.3 + 0.2 * plans[-2].mood["tone"]               # blocks.play_tune's woven tone
    cell = [(ep.beat0 + b - (4.0 - ep.blen), B.m_(nm), b) for b, nm, _ in T.LOGO_CELL]
    for i, (beat, m, b0) in enumerate(cell):
        is_land = i == 2
        dur = (tail - 1.2) * bpm_end / 60.0 if is_land else 0.5
        # WHY the "lead" bus (own15 used "piano"): the toolkit's name check measures the lead stem
        # alone; LEAD_TRIM (above) sets that bus to the piano bus's level, so the touch is the same
        band.piano("lead", beat, m, dur, LOGO_TOUCH[i] / hand, tone=tone, pedal=True, p=R11O.LOGO_PAN,
                   jit=(0.0 if is_land else 2.0), role="lead", canon=("logo", b0), early=B.LAND_EARLY)
    ring = (tail - 1.0) * bpm_end / 60.0
    from timing import perceived_delay
    for q, (nm, v) in enumerate(LAND_CHORD):
        band.piano("piano", land + q * 0.015 * bpm_end / 60, B.m_(nm), ring, v / hand, tone=-0.35,
                   pedal=True, p=-0.05, role="bass", early=B.LAND_EARLY - perceived_delay("piano", v / hand))
    band.landing = (t_land, cell[2][1])


def _render(orig):
    def render(band, plans, piece):
        if not getattr(piece, "mim13", False):
            return orig(band, plans, piece)
        # WHY the same swap-and-restore as film_r11_own15._render (only this piece changes)
        plans[-1].bars[0].chords = ["Eb/Bb"]
        old_logo = B.play_logo
        B.play_logo = _play_name
        piano = band.piano
        pick = plans[-1].beat0 + plans[-1].blen - 2.0
        hand = float(getattr(piece, "touch", 1.0) or 1.0)

        def piano_pickup(bus, beat, m, beats, vel, *a, **kw):
            if bus == "piano" and not kw.get("role") and pick - 1e-6 <= beat < pick + 0.1:
                hit = next((v for k, v in PICKUP.items() if note(k) == int(m)), None)
                if hit is not None:
                    return piano(bus, beat, note(hit[0]), beats, hit[1] / hand, *a, **kw)
            return piano(bus, beat, m, beats, vel, *a, **kw)

        band.piano = piano_pickup
        try:
            return orig(band, plans, piece)
        finally:
            B.play_logo = old_logo
            del band.piano
    render.mim13 = True
    return render


# WHY its own flag: every film_*.py is loaded together and each round's wrapper acts only on its own
# pieces (own15, own15r11, own15r12, this: mim13)
if not getattr(B.render, "mim13", False):
    B.render = _render(B.render)


def piece(name, sound=SOUND):
    p = G.start(name, 60.0, land=R10.LAND, chords=R12.CH128, tune=TUNE, odd=2, odd_at=30, peak=R12.PEAK128,
                changes=[(26, "peak")] + PAD_CURVE, recipe="demo", vary=VARY, seed=12, ending="short",
                lift=(2, 1.5), sound=dict(sound),
                notes="Make it mine round 13: the whole film in sketch D's style (128, the roll), shaped by small "
                      "changes: a calm opening, a firmer money chat, a breath on the bills, D's lift into the payoff")
    for s in p.sections:
        if s.label.startswith("bed"):
            s.figure = _bed_figure(s.bars)
            s.shape = SHAPE_BED
        elif s.label.startswith("lift"):
            s.shape = SHAPE_LIFT
        elif s.label.startswith("settle"):
            s.shape = SHAPE_SETTLE
    p.mim13 = True                                  # the own15 ending (see _play_name)
    p.mix = dict(p.mix or {}, lead=LEAD_TRIM)       # read at mix time, like goodbase's p.bed
    return p


FILMS = [Film("r13-mim", piece("r13-mim"), picture=R10.PICTURE, copy_to=None)]


def deliver():
    """make-it-mine.mp4 (the approved picture, its sound replaced by the music, which starts LAG s
    after the picture: his A1 pick) and make-it-mine-music.mp3 (the music alone, from 0)."""
    here = _os.path.dirname(_os.path.abspath(__file__))
    wav = _os.path.normpath(_os.path.join(here, "..", "out", "films", "r13-mim.wav"))
    _os.makedirs(DELIVER, exist_ok=True)
    mp3 = _os.path.join(DELIVER, "make-it-mine-music.mp3")
    mp4 = _os.path.join(DELIVER, "make-it-mine.mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav, "-b:a", "256k", mp3], check=True)
    ms = int(round(LAG * 1000))
    # WHY adelay + apad + -t 60: the music shifted LAG later, the film still exactly 60 s (the last
    # 0.15 s of the music is its silent tail; the name's ring is 3.75 s long)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", PICTURE_FILE, "-i", wav, "-map", "0:v", "-map", "1:a",
                    "-af", f"adelay={ms}|{ms},apad", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-t", "60", mp4],
                   check=True)
    print(mp3)
    print(mp4)


if __name__ == "__main__":
    import sys
    if "deliver" in sys.argv:
        deliver()

