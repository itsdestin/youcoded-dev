"""Round 15, "Own everything" (take3, version a: no pencil sound).

HIS ROUND-14 VERDICT on version a ("nearly"): "i still don't like that the music hits solidly on some
animations then hollows out for other words, like "software". and the music doesn't fit hte
"everything" scratch-out and cut-in."

WHAT ROUND 14 DID UNDER EACH EVENT (note list + the delivered audio, measured; "new sound" = how much
new sound starts there, against an ordinary moment of the film; the rocking eighths alone read ~+3 dB):
  own your data.   new chord (Abmaj9) + low root + tune C6   +5.9 dB   the only firm line
  intelligence.    tune B-flat 5 only (same chord, no root)   +2.7 dB   thin
  software.        new chord + low root, NO tune (a rest)     +3.1 dB   hollow: the top line vanished
  everything.      tune F5, softest tune note, no root        +3.6 dB   thin
  the stroke       the low root alone, same chord as before   +3.1 dB   the weakest moment of the film
  the writing      one ordinary eighth of the figure          +2.9 dB   nothing of its own
So "software" hollows out because its tune note was deliberately left out (to keep the tune under
66 % of the time), and the cross-out sat in an odd bar that the toolkit allowed no tune in, on the
SAME chord as the statement: nothing changed when the word was struck.

THIS SCORE (good base; one dimension varied: tempo 96, the picture's own grid):
  bar  beats  picture                                  chord      tune (top voice, same piano)
  1    0-3    you'll own / nothing. / and you'll /     Cm11       the cell, a note per line: Bb4 G5 F5 Eb5,
              be happy.                                           then THE BREATH: nothing new on beat 3.5
  2    4-6    the stroke (4), "everything." written    Ebmaj9     F5 on the stroke (the change: C minor
       (odd)  (4.5-5.3), the page turns (6)                       becomes E-flat major, one bass note moves),
                                                                  G5 as the hand writes, held: the resolution
  3    7-10   own your data. (7) / intelligence. (9)   Abmaj9 | Bb9sus   Eb5 | F5
  4    11-14  software. (11) / everything. (13)        Cm9 | Bb9sus      G5 | Bb5, then the logo's
                                                                  pick-ups Bb4 G5 on beats 14 and 14.5
  name 15     youcoded.ai (9.375 s, was 10.625)        Ebmaj9     F5: the logo, piano only
THE LIST: every line is the SAME event: a new chord, its low root, one tune note of the same touch,
the tune climbing one step a line (E-flat, F, G, B-flat) to "everything.", and the name is the next
step on the same two-beat pulse. THE CORRECTION is one gesture: the held breath, one change on the
stroke, the resolution under the hand. THE ENDING is "direct" (no ending bar): the name lands two
beats after "everything." like every other line, so the still poster before the name is 1.25 s (was 2.5 s)
and the film is 11.37 s (was 12.63 s).
MEASURED (the delivered soundtrack): level after data / intelligence / software / everything -20.2 / -19.8 /
-20.0 / -20.2 dB; the tune's register rises +13.7 / +13.7 / +14.9 / +13.3 dB on each (round 14: software +4.9).
Measured, never heard: nobody here can listen. `render.sh --notes r15-own`, `render.sh r15-own`.
"""
import goodbase as G
from films import Film
from motif import write

NAME = "r15-own"
BPM = 96.0
BEAT = 60.0 / BPM
LAG = 0.15                     # the film plays the music this late (take3-audio.py); NOT in this render
# WHY bars=3 + odd=3 + "direct": body bars 1, 3, 4 (4 beats) and the 3-beat odd bar 2 = 15 beats, and the
# name lands ON the next bar line, beat 15 = 9.375 s (round 14: two more beats of ending, 10.625 s)
LAND = G.R.land_after(3, BPM, "direct", odd=3, rit=1.0)
FILM_S = 341 / 30.0            # take3.tsx T3_FRAMES (11.367 s: the name, then 2.0 s of the finished poster)
# WHY the render is 0.15 s shorter than the film: the film delays it by LAG, so the music's own ending
# (with its fade to silence) finishes exactly on the film's last frame; nothing is cut off
LENGTH = round(FILM_S - LAG, 3)

# WHY one chord per LINE on the light page (two a bar): the lines arrive every two beats, and in round 14
# only the bar lines (data, software) got a new chord and a root, so the half-bar lines (intelligence,
# everything) were thinner; the songbook allows two a bar where the picture doubles its pace. The order
# Abmaj9 Bb9sus Cm9 Bb9sus climbs with the tune (roots A-flat, B-flat, C, then B-flat leaning into the
# name's E-flat); every change keeps common notes. The odd bar's chord is set below (Ebmaj9).
CHORDS = "Cm11 [Abmaj9 Bb9sus] [Cm9 Bb9sus]"
# WHY these tune notes: bar 1 is round 8's approved opening, one note of the cell per line (the first
# softer: "you'll own" is already on screen at frame 0). On the light page one note per line, each a step
# higher (E-flat 5, F5, G5, B-flat 5), every held note a tone of its chord (Eb in Abmaj9, F in Bb9sus,
# G in Cm9; B-flat is the root of Bb9sus and lasts one beat), so the four lines build evenly and the
# top note belongs to "everything.". B-flat 5 gives way on beat 14 to the logo's own pick-ups.
# WHY each list note lasts one beat, then a beat of the bed alone: held for two beats (the first draft)
# the top voice never stopped (the tune sounded 93 % of the time; liked pieces 55-66 %) and each new line
# arrived as a change of pitch inside a continuous line; with a beat of space before it, every line's
# note is a fresh arrival, the same on all four.
TUNE = [(1, write("Bb4/1@0.8 G5/1 F5/1 Eb5/1", label="the cell, a note per line")),
        (3, write("Eb5/1 r/1 F5/1 r/1 | G5/1 r/1 Bb5/1 r/1", label="the list: data, intelligence, software, everything"))]
# THE CORRECTION's tune, written for the odd bar's three beats (score.py allows a phrase that ends
# inside the odd bar): F5 on the stroke (the 9th of E-flat: a step above "be happy"'s E-flat, unresolved),
# then G5 as the hand writes "everything." (the major third: the resolution), held to the page's turn.
# F5 lasts half a beat (a passing note); G5 is a tone of Ebmaj9 and sounds lower in the pad (G4).
CORRECTION = write("F5/0.5 G5/2.5", label="the stroke, then the hand")

PIECE = G.start(NAME, LENGTH, land=LAND, vary={"tempo": BPM}, chords=CHORDS, tune=TUNE, odd=3, odd_at=2,
                seed=15, ending="direct", rit=1.0,
                notes="round 15 own: good base at 96 bpm; Cm11 | Ebmaj9 (odd) | Abmaj9 Bb9sus | Cm9 Bb9sus | name")

# ------------------------------------------------------------------ what the recipe cannot say
# WHY set on the built sections (as goodbase does for the figure): the recipes give the odd bar the
# chord of the bar before and no tune, and one figure for the whole piece.
_bar1, _odd, _list = PIECE.sections
assert _odd.label.startswith("odd bar") and _list.bars == 2, [s.label for s in PIECE.sections]
# WHY E-flat major 9 for the correction: C minor 11 and E-flat major 9 share every note but the bass
# (C, then E-flat), so the strike changes ONE thing, the word's meaning, minor to major; and the pad's
# notes carry on unbroken, the change is clean, not a jolt.
_odd.chords = [["Ebmaj9"]]
_odd.tune = [CORRECTION]
# THE FIGURES (the good base's rocking eighths, "b 2 3 2 4 2 3 2"; the tune takes the steps it plays on):
#   bar 1: the rock with its last eighth left out: the breath before the stroke (Eb5 and the pad ring on)
#   odd:   the rock (only its first three beats sound); its root on the stroke
#   3, 4:  the rock with the root struck again on beat 3 ("b^": the bar line's root has the figure's
#          downbeat accent x1.1, so the second root is struck x1.15 to match it), so every line gets its
#          root, not only the bar's first; the rock's upper step reaches the chord's third (C over A-flat,
#          E-flat over C: "4" and "5" from the G3 floor), so each chord is named, not two notes ticking;
#          bar 4 stops after "everything." so the logo's pick-ups are heard alone over the held chord
ROCK_BREATH = "b - 2 - 3 - 2 - 4 - 2 - 3 - r -"
ROCK = "b - 2 - 3 - 2 - 4 - 2 - 3 - 2 -"
ROCK_TWO_ROOTS = "b - 2 - 4 - 2 - b^ - 2 - 4 - 2 -"
ROCK_INTO_NAME = "b - 2 - 5 - 2 - b^ - 2 - r - r -"
_bar1.figure = [ROCK_BREATH]
_odd.figure = [ROCK]
_list.figure = [ROCK_TWO_ROOTS, ROCK_INTO_NAME]
# WHY the logo's held chord one beat late (the songbook's ending_chord_at, as the narrated book uses):
# with no ending bar it would otherwise be struck two beats before the name, ON "everything.", and make
# that one line heavier than the others; one beat late it sounds with the logo's first pick-up note.
PIECE.ending_chord_at = 1.0   # (moot now that the chord is left out below; kept so the switch reads plainly)
# WHY no pre-logo chord and softer pick-ups (fresh review, round 15): beat 14 has no picture event (the
# list is done, the name not yet on screen), yet the logo's held chord (low B-flat 1, E-flat 3, A-flat 3)
# and "you-co-" there measured the loudest moment before the name: 5.7 LU over the list lines (0.4 s
# loudness -11.1 against -16.0 to -17.2) and its low band 10 dB over their roots. So "everything.", the
# top of the even climb, sounded smaller than the empty beat after it: the "solid hit, then hollow" he
# named, moved to the end. Softening that chord barely moved it (three low notes, and the piano's level
# changes only ~2 dB per 0.1 of touch), and the last line's chord (B-flat 9 sus) still rings there, so
# it is left out; this also removes the A-flat 3 that rang into the name's E-flat chord (the roughest
# moment of the first r15 render). The pick-ups at 0.6 of the logo file's touch: measured -14.5 LU, 1.5-2
# LU over a list line (they are two notes in the window), so "-ded" on the name stays the one accent.
PIECE.ending_chord = False
PIECE.logo_pickup_touch = 0.6

# the picture (take3.tsx T3, round 15), for the report
FILM = Film(
    NAME, PIECE, copy_to=None,
    picture=[(0 * BEAT, "you'll own"), (1 * BEAT, "nothing."), (2 * BEAT, "and you'll"), (3 * BEAT, "be happy."),
             (4 * BEAT, "one stroke"), (4.5 * BEAT, "everything. (written)"),
             (6 * BEAT, "page turns"), (7 * BEAT, "own your data."), (9 * BEAT, "intelligence."),
             (11 * BEAT, "software."), (13 * BEAT, "everything."), (15 * BEAT, "youcoded.ai (name)"),
             (FILM_S - LAG, "end")])
