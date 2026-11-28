"""Round 12, "Make it mine": three new 15-second sketches over the stretch he judged in rounds 10
and 11 (39.375-54.375 s of the re-cut, film/out/r10/mim-recut.mp4: the bills, the chat, the email,
THE PAYOFF, the money page, line one), each built FROM the good base (goodbase.py) by changing two
dimensions, never more. Round 11's A is copied unchanged as the anchor (mim-a, "A is okay").

Measured, never heard: nobody here can listen.

WHAT HE SAID (campaign-round2-r11 answers, MIM-1): B and C were "truly terrible and discordant,
barely qualifyies as music. no melody or consistency"; "A is okay, but i still think i want to see
more approaches with different musical styles/tempos/energies/etc." On own15: "the first 5 seconds
of this are the most good 'base' sound i've heard yet". So: three approaches a non-musician can
name, each two steps from that base, each with one tune that comes back and chords you can follow.

WHY 39.375 and not 37.5 (the task text said 37.5-52.5): the clip he called "okay" (round 11 A,
copied as the anchor) starts at 39.375, the stretch he actually heard in rounds 10 and 11 (checked
frame by frame in round 11). Four clips over the same picture compare like for like.

THE PICTURE'S GRID: the film is cut on a 128 bpm bar grid (a bar = 1.875 s). In range (96-128)
only two tempos keep every cut on a beat: 128 (a picture bar = one bar of 4) and 96 (a picture bar
= exactly 3 beats). Anything between puts cuts between the beats.

THE THREE (the same chords per picture moment, the same tune, the same order in every sketch, so
only the feel differs):
  B "slower, gentle sway"  96 bpm (round 8's liked "Own everything" tempo), the base's rocking
                           pattern gently swung (every second eighth 35 ms late).
                           vary: tempo 96, swing gentle.
  C "half-time, floating"  128 bpm on the picture's bars, the rocking pattern on quarter notes:
                           one soft note per beat, so it moves at half the speed of A over the
                           same bar lines. vary: tempo 128, pattern quarters.
  D "A's flow + base tune" 128 bpm, the pattern rolls up the chord and back on every half-beat
                           (the base's eighths, a wider wave). vary: tempo 128, pattern roll.

THE TUNE IN THE WINDOW (all three): the cell "you-co-ded" on the bills (B-flat UP to G, F held, home),
the climb (F G A-flat | B-flat held) through the email, the cell AGAIN on the payoff, a falling
answer home on the money page. Every held note is a tone of its chord (the toolkit stops the build
otherwise). Outside the window the same three phrases come and go with two-bar rests.

    render.sh --notes r12-mim-b      (r12-mim-c, r12-mim-d)
    render.sh --sketch r12-mim-b r12-mim-c r12-mim-d from=39.375 len=15 picture=<mim-recut.mp4> lag=0.15
    render.sh --py film_r12_mim.py deliver
"""
import os as _os
import shutil

import numpy as _np

import film_r10_mim as R10
import goodbase as G
from films import Film
from motif import write

WINDOW = (39.375, 15.0)
LAG = R10.LAG
PICTURE_FILE = R10.PICTURE_FILE
DELIVER = "/home/destin/Documents/youcoded-campaign/round12/sketches"
ANCHOR = "/home/destin/Documents/youcoded-campaign/round11/sketches/mim-a.mp4"

CELL = G.TUNE_OPEN                                     # Bb4 G5 F5(held) | Eb5 D5 Eb5(held)
CLIMB = G.TUNE_CLIMB                                   # F5 G5 Ab5(held) | Bb5(held) G5
AGAIN = G.TUNE_AGAIN                                   # the cell over C minor 9 (G held)
# WHY C5 instead of the cell's D5 in the payoff's second bar: under it is A-flat major 9 (the money
# page), where D is not a chord tone and would sit a semitone under the pad's E-flat; C is
CELL_ON_AB = "Bb4/1 G5/1 F5/2 | Eb5/1 C5/1 Eb5/2"
# the answer falling home over A-flat major 9 (G, E-flat, C held: all its tones; F only passing)
ANSWER = "G5/1 F5/1 Eb5/2 | C5/2 Eb5/2"


def _tune(cell_at, climb_at, again_at, w):
    """The film's tune: the cell, the climb and the cell over C minor before the window (two-bar
    rests between), then in the window the cell, the climb, the cell on the payoff and the answer.
    w = the window's first bar (the bills)."""
    t = [(cell_at, write(CELL, label="the cell")), (climb_at, write(CLIMB, label="the climb")),
         (again_at, write(AGAIN, label="the cell over C minor")),
         (w, write(CELL, label="bills: the cell")), (w + 2, write(CLIMB, label="the email: the climb")),
         # WHY the plain cell here: at 128 both payoff bars are E-flat major 9, whose D is a tone
         (w + 4, write(CELL, label="the payoff: the cell again")),
         (w + 6, write(ANSWER, label="money: the answer home"))]
    return t


# ---------------------------------------------------------------- 128 bpm (C and D)
# 29 bars of 4 on the picture's bar lines, an odd bar of 2 beats at bar 30, the short ending's two
# pick-ups, the name at 56.25 (exactly round 10/11's grid: LAND = R10.LAND).
# WHY these chords (one per two bars, the base's rule): home for the plain app (bars 1-3, 0-5.6 s),
# then two-bar pairs, arranged so that in the window each pair starts ON a cut: C minor 11 on the
# bills (bar 22: holds the cell's F and E-flat), B-flat 9sus through the email (bars 24-25: holds the
# climb's A-flat and B-flat), E-flat major 9 ON the payoff (bar 26), A-flat major 9 on the money
# page (bar 28), carried through the odd bar into the ending. Every change keeps a common note.
CH128 = ("Ebmaj9 Ebmaj9 Ebmaj9 Cm11 Cm11 Abmaj9 Abmaj9 Bb9sus Bb9sus Ebmaj9 Ebmaj9 Cm9 Cm9 Abmaj9 Abmaj9 "
         "Bb9sus Bb9sus Ebmaj9 Ebmaj9 Abmaj9 Abmaj9 Cm11 Cm11 Bb9sus Bb9sus Ebmaj9 Ebmaj9 Abmaj9 Abmaj9")
# WHY the extra climb at bar 16 (first notes pass: 8 bars without the tune, bars 14-21, where
# liked pieces go at most 4): the climb over B-flat 9sus (16-17), then the money chat's four bars of
# bed alone before the bills
TUNE128 = _tune(4, 8, 12, 22) + [(16, write(CLIMB, label="the climb again"))]
# the payoff (bar 26) in global bars, for the lift; one shared, modest rise (round 10's LIFT)
PEAK128 = R10.PEAK

# ---------------------------------------------------------------- 96 bpm (B)
# At 96 a picture bar (1.875 s) is exactly 3 beats, so every cut falls ON a beat. WHY an odd bar of
# 3 beats at bar 4: it shifts the bar lines by one picture bar so the bills (39.375) and THE PAYOFF
# (46.875) fall on bar lines (bars 17 and 20); the other cuts land on beats 2, 3 or 4.
#   bars 1-3 at 0, 2.5, 5.0 s; the odd bar 4 at 7.5 s; bar 5 at 9.375 s; bar g at 9.375+2.5(g-5).
# The cost: with one odd bar allowed, the name cannot ALSO land at 56.25: 21 bars of 4 + 3 beats +
# the two pick-ups land it at 55.625, one beat (0.625 s) early. The sketch window ends at 54.375,
# before the name, so the clip is not affected; a full score at this tempo would need the name
# moved one beat earlier in the picture (or a different ending), which is his call.
LAND96 = G.R.land_after(21, 96.0, "short", odd=3)      # 55.625
# body bars (the odd bar 4 takes the chord before it, E-flat): home, then pairs; in the window
# (bars 17-22): C minor 11 on the bills (17-18), B-flat 9sus for one bar before the payoff (19: a
# cadence, the one place the base allows a one-bar chord), E-flat major 9 ON the payoff (20-21),
# A-flat major 9 on the money page and into the ending (22)
CH96 = ("Ebmaj9 Ebmaj9 Ebmaj9 Cm11 Cm11 Abmaj9 Abmaj9 Bb9sus Bb9sus Ebmaj9 Ebmaj9 Cm9 Cm9 Abmaj9 Abmaj9 "
        "Cm11 Cm11 Bb9sus Ebmaj9 Ebmaj9 Abmaj9")
# WHY the climb on bar 19 (one bar of B-flat 9sus) and not two bars: its second bar's held B-flat 5
# falls on the payoff's E-flat major 9 (B-flat is its fifth), so at 96 the tune climbs INTO the payoff
# (own15's placement); the cell then returns at bar 21, the answer is cut (the window ends at 22)
TUNE96 = [(5, write(CELL, label="the cell")), (9, write(CLIMB, label="the climb")),
          (13, write(AGAIN, label="the cell over C minor")),
          (17, write(CELL, label="bills: the cell")), (19, write(CLIMB, label="into the payoff: the climb")),
          (21, write(CELL_ON_AB, label="after the payoff: the cell again"))]
PEAK96 = 46.875

SKETCHES = {
    # WHY swing and not the lower register (first notes pass): from E-flat 3 the pattern alternated
    # G3 and A-flat 3 over A-flat major 9 (a semitone low in the piano, the muddy rub the base
    # avoids) and over C minor 11 struck only F3 and G3, leaving the chord without its E-flat. The
    # gentle swing (35 ms) is the owner's other liked pulse (E2 "i realllllly like BOTH c and d")
    "b": dict(label="B: slower, with a gentle sway", vary={"tempo": 96, "swing": "gentle"}),
    "c": dict(label="C: half-time, floating", vary={"tempo": 128, "pattern": "quarters"}),
    # WHY relabelled (fresh review, 2026-11-28): in the window the roll spans A-flat 3 to E-flat 4,
    # the same span and speed as round 11 A's figure (B-flat 3 to F4, eighths at 128), so D is "A
    # with the base's tune and chords", not a new energy; "rolling and lively" overpromised. At 128
    # the tempo is one of the two changes and every other pattern sits as close to A as this one.
    "d": dict(label="D: A's speed and flow, with the good base's tune", vary={"tempo": 128, "pattern": "roll"}),
}


def piece(key):
    s = SKETCHES[key]
    name = f"r12-mim-{key}"
    common = dict(recipe="demo", vary=s["vary"], seed=12, ending="short", lift=(2, 1.5),
                  notes=f"Make it mine round 12, {s['label']} (good base, varied: {s['vary']})")
    if s["vary"]["tempo"] == 96:
        # WHY changes=[(20, "peak")]: the payoff is global bar 20 at 96 (see above)
        return G.start(name, 60.0, land=LAND96, chords=CH96, tune=TUNE96, odd=3, odd_at=4,
                       peak=PEAK96, changes=[(20, "peak")], **common)
    return G.start(name, 60.0, land=R10.LAND, chords=CH128, tune=TUNE128, odd=2, odd_at=30,
                   peak=PEAK128, changes=[(26, "peak")], **common)


FILMS = [Film(f"r12-mim-{k}", piece(k), picture=R10.PICTURE, copy_to=None) for k in SKETCHES]


def deliver():
    """mim-b/c/d.mp4 from the sketches (out/sketches/r12-mim-?-sketch.*): the sketch's audio, a plain
    gain to -16 LUFS (no limiter), refused if the true peak would pass -1 dBTP; the picture copied.
    mim-a.mp4 is round 11's A, copied byte for byte (the anchor)."""
    import subprocess
    import tempfile
    import pyloudnorm as pyln
    import soundfile as sf
    from scipy.signal import resample_poly
    _os.makedirs(DELIVER, exist_ok=True)
    shutil.copyfile(ANCHOR, _os.path.join(DELIVER, "mim-a.mp4"))
    print(f"mim-a: {_os.path.join(DELIVER, 'mim-a.mp4')}  (round 11 A, unchanged)")
    sk = _os.path.normpath(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), "..", "out", "sketches"))
    for key in SKETCHES:
        y, sr = sf.read(_os.path.join(sk, f"r12-mim-{key}-sketch.wav"), always_2d=True)
        y = y * 10 ** ((-16.0 - pyln.Meter(sr).integrated_loudness(y)) / 20)
        tp = 20 * _np.log10(_np.abs(resample_poly(y, 4, 1, axis=0)).max())
        if tp > -1.0:
            raise SystemExit(f"mim-{key}: true peak {tp:.2f} dBTP at -16 LUFS; not delivered")
        with tempfile.TemporaryDirectory() as td:
            wav = _os.path.join(td, "a.wav")
            sf.write(wav, y, sr, subtype="PCM_24")
            mp4 = _os.path.join(DELIVER, f"mim-{key}.mp4")
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", _os.path.join(sk, f"r12-mim-{key}-sketch.mp4"),
                            "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k",
                            "-t", f"{WINDOW[1]:g}", mp4], check=True)
        print(f"mim-{key}: {mp4}  -16.0 LUFS, true peak {tp:.2f} dBTP")


if __name__ == "__main__":
    import sys
    if "deliver" in sys.argv:
        deliver()
