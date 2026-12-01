"""Round 14, "Own everything" (take3): new music for the new, shorter-correction cut.

HIS ROUND-13 VERDICT ("nearly"): "i dont really like the sound effects for the pencil still. feels
incongruent with the music. also too many steps/too much time allocated to the scratch-out and
rewrite". So the picture now crosses "nothing." out with ONE stroke and writes "everything." on the
next half-beat (the full stop is part of the same sweep: no separate tap), and the light page's four
lines get two beats each instead of one. The round-8 score cannot follow that cut, and it carried
faint held strings and a deep sine bass (both now forbidden), so this is a NEW score from the good
base (SONGBOOK Rule 0), keeping what he approved about round 8: its feel (96 bpm, soft felt
rocking eighths, C minor on the dark page turning to major on the light one), the tune at the start
(one note of the cell per line of type) and under the name (the piano-only logo), and the picture
leading the music (the film plays this 0.15 s after the picture, his alignment pick "c").

GOOD BASE, ONE DIMENSION VARIED: tempo 96 (the base is 120; 96 is round 8's and the picture's own
grid). Everything else is the base: the rocking eighths from G3, the piano's own root on beat 1,
the three-note pad, the rich chords, the woven tune. No strings, no sine bass, no sub, no drums.
The odd bar (3 beats, global bar 2) is a timing fix for the shorter correction, not a new metre.

THE GRID (beat 0.625 s; the picture's hit table is take3.tsx T3):
  bar  beats  seconds      picture                                   chord     tune (top voice)
  1    0-3    0.0-2.5      you'll own / nothing. / and you'll /      Cm11      the cell, a note per line:
                           be happy.  (one line per beat)                      Bb4 G5 F5 Eb5
  2    4-6    2.5-4.375    ONE stroke through "nothing." (beat 4),   (Cm11)    none (the odd bar): the
       (odd)               "everything." written (beat 4.5, 0.5 s),            root on beat 4 is the stroke
                           page turns through purple (6.5-7)
  3    7-10   4.375-6.875  own your data. (7) / intelligence. (9)    Abmaj9    C6 (the turn, the peak), Bb5
  4    11-14  6.875-9.375  software. (11) / everything. (13)         Bb9sus    (rest), F5 held on "everything."
  end  15-16  9.375-10.625 (the poster holds)                        ending    the logo's pick-ups
  name 17     10.625       youcoded.ai                               Ebmaj9    the logo (piano), rings to the end
Four musical moments only (SONGBOOK): the opening (the cell), the turn (Abmaj9 and C6 as the page
turns light), the payoff (F5 held on "everything."), the name (the logo).

VERSIONS: FILM renders <name>.wav (music + version b's pencil) and <name>-no-pen.wav (version a:
the music alone; the stroke is marked by the bar line itself, the piano's low root and the
pattern's downbeat landing with it). Version b's pencil is made here (effects below): far softer
than round 13's, pitched to the chord that is sounding, and placed on the grid.
Measured, never heard: nobody here can listen. `render.sh --notes r14-own`, `render.sh r14-own`.
"""
import numpy as np
from scipy import signal as sg

import goodbase as G
from dsp import SR
from films import Film, place_effect, soften
from motif import write

NAME = "r14-own"
BPM = 96.0
BEAT = 60.0 / BPM
LAG = 0.15                     # the film plays the music this late (take3-audio.py); NOT in this render
# WHY bars=3 + odd=3: body bars 1, 3, 4 (four beats) and the 3-beat odd bar 2 = 15 beats, then the
# short ending's two beats; the name lands on beat 17 = 10.625 s, where take3.tsx puts the logo
LAND = G.R.land_after(3, BPM, "short", odd=3)
FILM_S = 379 / 30.0            # take3.tsx T3_FRAMES (12.633 s)
# WHY the render is 0.15 s shorter than the film: the film delays it by LAG, so the music's own
# ending (with its fade to silence) finishes exactly on the film's last frame; nothing is cut off
LENGTH = round(FILM_S - LAG, 3)

# WHY these chords: round 8's arc, kept (C minor under "you'll own nothing", the page turning to
# major as it turns light, a suspended chord leaning into the name's E-flat). One name per 4-beat
# bar; the odd bar keeps Cm11 (the pen works inside the dark page's chord).
CHORDS = "Cm11 Abmaj9 Bb9sus"
# WHY the cell in quarter notes from beat 0: round 8's approved opening, one note per line of type
# (the first softer: "you'll own" is already on screen at frame 0). WHY half notes on the light
# page: the lines now arrive every two beats, so the tune moves with them, a falling line from the
# peak (C6 on the turn, B-flat on "intelligence.") to F5 held on "everything.", every held note a
# chord tone (C, B-flat in Abmaj9; F in Bb9sus), then the logo's you-co-ded. WHY a rest on
# "software.": with a note there too the tune sounded 79 % of the body (accepted pieces 55-66 %), and
# the bar line's new chord (Bb9sus) already marks that line.
TUNE = [(1, write("Bb4/1@0.8 G5/1 F5/1 Eb5/1", label="the cell, a note per line")),
        (3, write("C6/2 Bb5/2", label="the turn: data, intelligence")),
        (4, write("r/2 F5/2", label="everything"))]

PIECE = G.start(NAME, LENGTH, land=LAND, vary={"tempo": BPM}, chords=CHORDS, tune=TUNE, odd=3, odd_at=2,
                seed=14, notes="round 14 own: good base at 96 bpm; Cm11 | odd | Abmaj9 | Bb9sus | logo")

# ------------------------------------------------------------------ the picture (take3.tsx T3)
STRIKE = 4 * BEAT                 # 2.5 s: one marker stroke, 0.2 s
STRIKE_LEN = 0.20
WRITE = 4.5 * BEAT                # 2.8125 s: "everything." written, full stop included
SWEEP = 0.50

# ------------------------------------------------------------------ version b: the soft pencil
# WHY a pitched pencil (his note: the old pen "feels incongruent with the music"): round 13's pen was
# broadband noise with one fixed body resonance, 10-14 dB under the music: a sound from outside the
# piece. This one is the same felt-on-paper breath, but most of its energy is in narrow resonances
# ON the notes of the chord sounding at that moment (C minor 11: C, E-flat, G, B-flat around the
# tune's register), so it rings in key, like air through the piano's own chord; it is 20-22 dB under
# the music (was 10-14), low-passed at 2.5 kHz (was 4 kHz), and it starts exactly on the grid
# (beat 4 and beat 4.5), so it moves in time with the figure.
CHORD_HZ = [261.63 * 2 ** (k / 12) for k in (12, 15, 19, 22)]     # C5, Eb5, G5, Bb5


def _speed(n, shape):
    x = np.linspace(0, 1, n)
    if shape == "stroke":
        # take3.tsx penCurve: quick landing, fast middle, a slight drag at the lift
        pos = np.interp(x, [0, 0.12, 0.8, 1], [0, 0.07, 0.9, 1])
        v = np.gradient(pos, x)
    else:
        # the letters: a gentle swell per letter, never stopping (cursive), ten letters
        v = 0.4 + 0.6 * np.sin(np.pi * (x * 10 % 1)) ** 2
        v *= np.sin(np.pi * x) ** 0.5
    return v / v.max()


def _pencil(speed, seed, tuned=0.75):
    """Felt on paper, tuned: filtered noise whose loudness follows the pen, `tuned` of it through
    narrow resonances on the chord's notes. Slightly wide; nothing above about 2.5 kHz."""
    r = np.random.default_rng(seed)
    n = len(speed)
    k = int(0.015 * SR)
    amp = np.convolve(speed, np.ones(k) / k, mode="same") ** 0.8
    out = np.zeros((n, 2))
    for ch in range(2):
        w = r.standard_normal(n)
        air = sg.sosfiltfilt(sg.butter(2, [300, 2200], btype="bandpass", fs=SR, output="sos"), w)
        ring = np.zeros(n)
        for f in CHORD_HZ:
            # WHY a narrow band (Q about 30): enough to be heard as the pitch, short enough
            # (rings ~20 ms) that it still follows the pen's movement and never becomes a note
            b, a = sg.iirpeak(f, 30.0, fs=SR)
            y = sg.filtfilt(b, a, w)
            ring += y / (np.sqrt(np.mean(y ** 2)) + 1e-12)
        ring /= np.sqrt(np.mean(ring ** 2)) + 1e-12
        air /= np.sqrt(np.mean(air ** 2)) + 1e-12
        out[:, ch] = ((1 - tuned) * air + tuned * ring) * amp
    return out


def effects(music, plans, piece):
    out = np.zeros_like(music)
    rows = []
    x = soften(_pencil(_speed(int((STRIKE_LEN + 0.04) * SR), "stroke"), 41), 2500.0)
    rows.append(dict(place_effect(out, x, STRIKE, music, -20.0), what="the one stroke through 'nothing.'"))
    x = soften(_pencil(_speed(int(SWEEP * SR), "letters"), 42), 2500.0)
    rows.append(dict(place_effect(out, x, WRITE, music, -22.0), what="'everything.' written"))
    return out, rows


FILM = Film(
    NAME, PIECE, effects=effects, copy_to=None,
    picture=[(0 * BEAT, "you'll own"), (1 * BEAT, "nothing."), (2 * BEAT, "and you'll"), (3 * BEAT, "be happy."),
             (STRIKE, "one stroke"), (WRITE, "everything. (written, stop included)"),
             (6.5 * BEAT, "page turns (half a beat, through purple)"),
             (7 * BEAT, "own your data."), (9 * BEAT, "intelligence."), (11 * BEAT, "software."),
             (13 * BEAT, "everything."), (17 * BEAT, "youcoded.ai (name)"), (FILM_S - LAG, "end")])
