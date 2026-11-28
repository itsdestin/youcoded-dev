# The youcoded songbook

Every film's music is composed in code, here. **Part 1 is the brief: read it whole before writing a
note (five minutes).** Part 2 is how the toolkit does what the brief asks. Part 3 is reference.
Nobody here can listen: you judge by note lists and measurements, say so, and never claim
something sounds good. Nothing musical is ever added or bent to move a measurement.

---

# Part 1. The brief

## The goal

In the owner's words: **"unique music for each ad that still feels well within the bounds of the
'same' brand music"**, and music that lines up better with the pictures. He prefers code-made
music (every piece can be forked and changed). Round 8's "Own everything" is "among the better
ones" so far.

## What never changes, and what each film changes

**The fingerprint (every film):** our soft felt piano; E-flat major and its relative C minor;
rich chords (9ths, sus, add9); the three-note tune "you-co-ded" (B-flat, G, F); the quiet or
piano-only logo as the piece's last phrase; one room. **Never:** drums, claps or clacks; a
"thwip", fake-out, whoosh or riser; scratchy pens (a soft pen only); a sound effect taken from a
shared kit (effects are made per film); more than one piece of music in a film.

**Per film:** the tempo, the feel (straight or gently swung), the chord order, the register,
how much of the tune is heard, the energy, the length.

## The settled palette (his answers, 2026-11-25 element deck)

| Element | Settled | Toolkit default (style "v4") |
|---|---|---|
| Piano | "A: ours, soft" | upright felt piano, pulse touch 0.28 |
| Brightness | "B: middle" | the same capped shine on every piano note (not the tune alone) |
| Room | "B: today" | one shared room for every layer |
| Chords | "B: rich" | 9th, sus and add9 chords |
| Pulse | "i realllllly like BOTH c and d" | the chord-following figure; `swing="gentle"` (35 ms) is the other |
| How full | "c is totally acceptable" | a full texture is fine when it is one piece (see below) |
| Endings | "prefer b/c to a" | the quiet logo; `logo="piano"` the other; no full blend |
| Strings | "wayyy too harsh/overpowering" | not available by default (the soft pad or the ringing piano hold) |
| The old "menu music" form | "drop the menu-music form" | cycles retired from the recipes |

## Rule 0: start from the good base, change one or two things (round 11)

On round 11 he called own15's first 5 seconds "the most good 'base' sound i've heard yet ... nice/
hopeful and well composed" and purple "pretty good"; the two sketches written from scratch (mim B,
C) were "barely music". The liked clips share one recipe, now `src/goodbase.py` (worked example
`src/film_goodbase.py`); every new score starts FROM it:

- **The base.** E-flat major 9 for the first two bars, then one chord per two bars (Cm11/Cm9,
  Bb9sus, Abmaj9; one a bar only at a cadence or a doubled picture pace). The piano's own root on
  beat 1 of each bar. The rocking eighths `b 2 3 2 4 2 3 2` from G3 (B-flat 3 on every off-beat, D4
  and E-flat 4 on the beats): every eighth struck, the same rhythm every bar. A three-note pad just
  above it (F4 G4 B-flat 4), held. Touch 0.28-0.32, the tune 0.08 firmer on the same piano. The
  tune after one or two bars of bed, as the cell itself (B-flat 4 UP to G5, F5 held, then home:
  `Bb4/1 G5/1 F5/2 | Eb5/1 D5/1 Eb5/2`), returning later. Tempo 96-128.
- **Varying safely.** Change ONE or TWO of: tempo, pattern (`rock`, `quarters`, `rock-up`, `roll`),
  register, chord colour, density, swing (`goodbase.start(vary=...)` refuses a third). Keep the
  tune and the harmony clear: the root heard in the piano, every beat struck, the cell recognisable.
  More style, energy or tempo variety comes from more sketches, each two steps from the base, not
  from one sketch that changes everything.
- **No style imitation from a description.** Never write "in the style of" an artist or track
  from text (round 11: Overmono from press notes, none describing the sound). Nobody here can hear
  the original; the result keeps the devices and loses the music. Borrow a device only as one
  named variation of the base, and say it was borrowed.
- **Never** a sine sub or "thump" as the only bass (a low sine is felt, not heard: the chords
  vanish), a pattern only between the beats, a beat that shifts, two notes ticking as a "chord",
  parts that come and go bar to bar. Each of these is measured (the is-it-music readings below).
- **Readings passing is not music.** Round 11 B and C passed every reading. Read the note list as
  a listener: is there a tune that comes back, can the chord be named from what is heard, is
  every beat struck, does the pattern last?

## Rule 1: one piece of music, not layers

His real complaint, across every round, was never "busy" or "repetitive" as such: it was
**"different instruments playing entirely their own song at different volume levels"**, a tune
"randomly thrown in on top", high notes "not blended as part of a well-unified track", strings
that "overpower". A full texture is welcome when it is one piece. So:

1. **One harmonic plan, and every layer is written from it.** One chord at a time; the pad, the
   figure, the bass and the tune all take their notes from it. No layer follows its own private
   rule (a fixed pool over every chord, a drone that leaves out the root).
2. **The tune is the top voice of that same music.** It is stated by the same hands that play
   the bed: the same piano, a neighbouring register, the same eighth-note grid and accents, a
   touch at most a little firmer. It stands out by being on top, never by being a different
   sound. Nothing sounds above it except its own echo.
3. **Harmony first, from the tune.** Every held tune note (1.5 beats or longer) is a tone of the
   chord under it, and where it can be, the same pitch is sounding lower in the bed. If a chord
   is fixed, move the phrase within the key; if neither fits, leave the tune out.
4. **Layers interlock in register.** Bass, pad, figure and tune each own a stretch of the
   keyboard and touch the next one; no wide empty gap, no two layers fighting in one spot.
5. **Levels move together, in a clear order.** One dynamic shape for every layer (beat 1
   strongest everywhere); one gentle glue over the piano. Close is not equal: the tune leads by
   about 3 dB (`tune_lift` 0.18, reading `tune-lift` +2.5 to +6), the figure under it, the held
   layer under that. Everything at one level is what he heard as layers that "fight for attention".
6. **One room.** The same reverb on every layer; nothing panned far from the rest.
7. **Nothing enters or leaves abruptly.** A layer fades in over two bars or is there from the
   start.
8. **At most three or four layers have notes in any bar.**
9. **Clear parts, not mush** (round 10: "the notes ... mush together", "poor/compressed"). The
   master was NOT squashing it (limiter at most 1.2 dB); the writing was. No semitone rings on
   under the next chord (`pad_handover="clean"` lets a pad note go in 0.35 s when the next chord
   rubs against it; `semitone-rub` liked 15-18 %, rejected 33-41 %). The 150-500 Hz band goes
   to at most two of bass, figure and pad: the pad three notes, above the figure's top note
   (`low-mid-share` liked 48-52 %, round 10 64-69 %). The loudness moves: rests, a thinner bar,
   a softer phrase (`loudness-range` liked 2.6-3.2 LU; 0.8 is a flat wall). A faster or swung
   B of the same notes adds overlap: thin it, do not just speed it up (purple B: "a LOT more").

## The tune

The three notes are the brand, not a sticker. Weave them in: as the top notes of the figure,
as whole phrases of two bars or more, landing on a key word or the payoff. **The tune may be
absent** when it would be forced: the logo at the end is always the tune. When it is there, it
is there as a line (the pieces he accepted carry it about half to two-thirds of the time), not a
three-note fragment that appears for two seconds and vanishes.

## Energy matches the film

Read the film's cut rate, the pace on screen and the narrator's pace. **A lively film gets
lively music** (on "Make it mine": "the music needs to better match the busier/higher-energy
nature of this specific video"): a faster tempo, a fuller figure, the swung pulse, a higher
register (two of these per sketch, from the good base). A calm film gets fewer notes, not just quieter ones.

## The picture

- **One shared beat grid** for picture and music (he said yes to designing both on one beat).
- **Scene cuts on bar lines**, small events on beats (his pick on "Make it mine": the cut
  re-timed so every cut lands on a bar line).
- **The music lands just after the picture, never before it**: about 0.05 to 0.15 s (his pick
  on "Own everything": the music about 0.15 s after).
- **Only four moments get a musical moment**: the opening, the turn, the payoff and the name.
  Everything else is carried by the grid.

## Under a narrator

About **120 bpm with room for her breaths** (his pick, "D: 120 with breaths"). The music
supports her and never chases her syllables; no melody in her range (F3-E5) while she speaks;
the level is set by hand per section, never ducking on each word. Round 10 (her 15-17 LU over
the music: "FAR too loud", "piano is also fighting her voice"), so:

- **Her voice is treated and levelled** (`voicemix.prep`, automatic for v4: 70 Hz high-pass, a
  de-esser, a 2.5:1 levelling compressor, -1.5 dB at 3.4 kHz). Never record or generate a voice.
- **Give no `music_db`.** `voice_mux=dict(path, t_from, start_at)` sets her at -16 LUFS and the
  music **10 LU under her** (`gap_lu`, 8-12; `music_db` only for a level you mean by hand).
- **Struck notes go in her pauses.** While she speaks: a held chord, at most about one soft
  attack a second (`starts-under-her`), nothing high and ticking (a B-flat 5 tick sits right in
  her 250 Hz-3 kHz band). Bed notes struck inside her words play 0.05 softer automatically
  (`voice_touch`). Movement, the figure and fills belong to her pauses.
- **The margin**: a worst 1.67 s window under 3 dB over the music is a hard fault; 3-6 dB means
  thin the music in that phrase, never lower the whole film.

He still hears her read as "too fast/harsh" and picked a re-record: the music cannot fix that.

## The process (approved)

1. **Palette**: done (the table above).
2. **Two 15-second feel sketches per film** (two tempi or feels over the same stretch of
   picture, each one or two steps from the good base) for his ear: `render.sh --sketch feel-a feel-b from=S picture=film.mp4`.
3. **The full score** of the sketch he picks, then `render.sh --shelf <film>` and the report.

**Ears check, before he hears anything:** `ears.sh <sketch.mp4> [more ...]` listens to the
rendered sound (notes transcribed back, chords heard, pulse, two learned listeners) and sets each
clip against today's liked clips. Read its "Watch" lines and the "against the clips he liked"
lines; a sketch with two or more readings on the disliked side, or below its sibling sketch on
Audiobox enjoyment and CLAP "chaotic", goes back to the composer with the reason. It ranks two
sketches of one film fairly well (it agreed with his round-11 picks, 3 of 3, measured without
round 11); it cannot say whether he will like a piece (`ears/calibration.md`). When he gives a
verdict, add the clip to `ears/labels.json` and rerun `ears.sh --calibrate`.

Test on many films and cuts, not one: a rule that only works on "Own everything" is not a rule.
Review decks use the standard deck format (`scripts/ui-review/`), never a one-off style.

## His rulings, verbatim

- E1 (narrator): "D: 120 with breaths" ... "she just seems to fast/harsh for our music selection maybe."
- E2 (pulse): "i realllllly like BOTH c and d"
- E3 (busy): "c is totally acceptable. i think my issue with the "busy" music is it felt like
  different instruments playing entirely their own song at different volume levels. c still feels
  like a single unified song. also in a for example, the high piano notes around 14s and elsewhere
  still feel a little thrown-in and not blended as part of a well-unified track"
- E4 "A: ours, soft". E5 "B: middle". E6 "B: today". E7 "B: rich".
- E8 (tune): "the way this is integrated feels to clash with the underlying base music/notes quite a bit."
- E9 (held layer): "those strings are wayyy too harsh/overpowering."
- E11 (endings): "a sounds a bit too harsh and doesnt quite fit the rest of the ustic. prefer b/c to a"
- F1 (family): "upbeat doesnt sound at all like the others. the strings fully overpower everything.
  also these all still feel like the different instruments are kinda just doing their own thing
  instead of forming single unified pieces"
- A1: "i think c is best?" (music ~0.15 s after the picture). A2: "i think b is probably best,
  but i think the music needs to better match the busies/higher-energy nature of this specific
  video/ad." A3 (one shared beat): yes.
- R4 (the tune): "the current integration is genuinely just bad. feels like we're just randomly
  thowing it in on top of music for the sake of it instead of integratiing"
- R5: "Keep the sound improvements, drop the menu-music form". R7: "we should test on a bunch of
  different films/cuts. also we should use the proper review deck format from now on. dont create
  unique deck styling"
- Standing: no drums, claps or clacks; no thwip or fake-out; soft pen only; effects per film;
  "the voice always wins".

---

# Part 2. The toolkit

## Commands

Run from anywhere as `scripts/campaign/sound/songbook/render.sh ...`:

```
render.sh --brief  <film>              # the brief, card hold times, tempo fit to the picture, her pace, motion grid
render.sh --notes  [--log] <film>      # the notes bar by bar, the chords (tune-led changes shown), the
                                       #   pad voicings, the hard checks and the unity readings (~1 s, no audio)
render.sh --sketch <film> [<film2>] [from=S] [len=15] [picture=x.mp4] [pic_from=S] [lag=0.10] [k=v ...]
                                       # a feel sketch: that window of each piece, music `lag` s after the
                                       #   picture, to out/sketches/<name>-sketch.mp3 (+ .mp4); her voice
                                       #   from voice_mux; k=v (e.g. swing=gentle) adds a one-switch B
render.sh <film>                       # the full render: out/films/<name>.wav, -bed.wav, the report
render.sh --shelf  <film>              # its readings and tone next to the reference shelf (reference/)
render.sh --deliver <film> <dir> [picture=x.mp4] [from=s]   # mp3, and the mp4 with a picture
render.sh --py -c "import recipes as R; print(R.land_after(8, 112, 'short'))"   # one toolkit function
```

`SONGBOOK_NO_COPY=1` keeps a render in `out/` (the two old films otherwise copy into the editor's
folder). Never run `render.sh` with no arguments while others compose (it re-renders everything).

## A film file (the worked example: `src/film_woven.py`)

```python
import recipes as R
from films import Film
from motif import write

BPM = 112.0
LAND = R.land_after(8, BPM, "short")          # or the editor's frame for the name: BRIEF.logo_at
TUNE = [(2, write("Bb4/1 G5/1 F5/2 | Eb5/1 F5/1 G5/2", label="statement")),
        (5, write("Ab5/1.5 G5/0.5 Eb5/2 | F5/1 G5/1 Bb5/2", label="answer"))]
PIECE = R.type_short("woven-example", round(LAND + 1.8, 3), land=LAND, bpm=BPM, seed=3, subtle=True,
                     tune=TUNE)                # chords=None: tune-led (the recipe bends its chords to the tune)
FILM = Film("woven-example", PIECE, copy_to=None)
```

A film lives in `src/film_<key>.py` exposing `FILM` (or `FILMS`); it is found automatically.
For two feel sketches, write two pieces (e.g. `FILMS = [Film("x-feel-a", ...), Film("x-feel-b", ...)]`).

## What the recipes do now (style "v4")

`recipes.type_short` (10-20 s), `recipes.app_demo` (30-75 s), `recipes.narrated` (30-75 s, under a
voice) all return a v4 piece unless told `style="v3"` (the older pieces are pinned to it).

- **The woven tune** (`options.tune_voice="woven"`): tune notes play on the bed's piano bus with
  its tone, shine and room, at the figure's touch + 0.08, struck with the band (3 ms ahead, not
  15). A figure or pulse note on the same step as a tune note gives the step to the tune; a bed
  note under a sounding tune note is moved down an octave (rhythm unchanged).
- **Tune-led chords**: with `chords=None`, each half-bar under a held tune note that the default
  chord does not hold changes to the closest chord that does (printed in `--notes`). With
  composer-written chords, a held tune note outside its chord STOPS the build with the bar, the
  note and the chords that would hold it; `tune_fit="allow"` only for a rub you mean.
- **The pad** is voiced to include the chord's root and every held tune note's pitch (unless
  that would grind a semitone or major seventh against the bass; the note dump shows it).
- **Defaults**: pulse "chord" (round 8's figure, touch 0.28), `swing` "straight" | "gentle",
  sustain "pad" | "ring", `pad_level` -4, the quiet logo (`logo="piano"` or `"none"`),
  recipe B's tune as two-bar phrases about half the time with the peak phrase at the peak,
  recipe C keeps its high two-note pulse under her (the chord figure would sit in her range).
- **Refused in v4**: `cycles=` (retired), `sustain="held"` (strings), `logo="blend"`.
- **The sound** (engine/options.py, profile "v4"): one shared room (hall 0.22, room 0.10 on every
  layer, the sub dry), the same capped shine on every piano note, one gentle glue across all piano
  buses (at most 2 dB), pans within +-0.15, and on any bowed bus HP 80 Hz / LP 4.5 kHz / -3 dB at
  3 kHz. Everything is still a switch (`Piece.sound`, `SONGBOOK_SOUND`).

## The readings (instead of the dashboard)

A v4 report is the hard faults (clipping, silence, an unmarked clash, the narrator masked, the
wrong length: these fail a render) plus the **unity readings** (`src/unity.py`), never a
failure: `tune-in-harmony`, `tune-in-bed`, `above-tune`, `tune-duty`, `layers-per-bar`,
`struck-together`, `levels-together`, `level-gap`, `held-2-6k-share`, `one-room`, `tone`, and
the clear-parts readings `semitone-rub`, `tune-lift`, `low-mid-share`, `loudness-range`,
`limiter`; the is-it-music readings (`src/musical.py`, round 11) `tune-returns`, `tune-gap`,
`chords-per-bar`, `root-heard`, `chord-heard`, `notes-in-key`, `bed-notes-per-bar`,
`beats-struck`, `on-the-grid`, `rhythm-holds`, `parts-come-and-go`, `electronic-notes` (each with
its worst 4 bars where a stretch can hide in a long film); under a narrator (`src/voicemix.py`)
`voice-gap`, `voice-treatment`, `voice-hard`, `starts-under-her`, `her-band-share`,
`touch-under-her`; and from the finished mix, if `ears.sh` has been run once (`src/ears_bridge.py`;
`SONGBOOK_EARS=0` skips its ~20 s) `ears-watch`, `ears-enjoyment`, `ears-chaotic`, `ears-pulse`,
`ears-novelty`. A `*`
marks a reading outside where the accepted pieces sit. Read them next to the shelf
(`render.sh --shelf <film>`, `reference/README.md`); report them as numbers; change the music
only for a musical reason.

---

# Part 3. Reference

## Harmony

- One chord per two bars by default, one per bar only at a cadence or under a moving tune.
- The vocabulary (`tune.VOCAB`): Ebmaj9, Ebadd9, Ebsus2, Cm9, Cm11, Abmaj9, Abmaj7#11, Fm9, Gm7,
  Bb9sus, Ab/Bb, Bbsus4 and the plain chords. A borrowed colour (Abm, Db, F7) at most once a film.
- Every change keeps at least one note of the last chord. Chords as a string, one name per
  4-beat bar, `[Ab Bbsus]` for two in a bar; the odd bar keeps the chord before it.
- Which chords hold which tune notes: F is in Ebmaj9, Ebadd9, Cm11, Bb9sus, Fm9 (not Cm9, Abmaj9);
  G in Ebmaj9, Cm9, Abmaj9; A-flat in Abmaj9, Bb9sus, Fm9; B-flat in Ebmaj9, Cm9, Bb9sus.

## The phrase bank (`tune.PHRASES`) and writing your own

`cell`, `cell-on`, `cell-long` (2 bars), `falls`, `question` (2 bars), `climb`, `settle`, `rise`
(2 bars), `answer`, and for the peak only `higher`, `from-top`, `peak-arc` (reach C6). Or write a
line: `motif.write("Bb4/1 G5/1 F5/2 | Eb5/1 F5/1 G5/2")` (`~/2` ties over a bar line, `pickup=1`).
`tune=[(bar, phrase)]`, bars counted over the whole piece; the odd bar takes no tune.

## Timing

- **The tempo comes first**: `fit_tempo` (`--brief`) against the picture's moments, or her band.
  A moment is "on" when heard 15 ms early to 45 ms late; the name within 10 ms (hard). One odd bar
  (`odd=1|2|3`, `odd_at=`) and the ending's slowing (`rit=0.75-0.85`, `1` for the short ending)
  are the only fitting tools. A picture cut to its own beat takes that tempo.
- **Music after picture**: in a sketch, `lag=` (0.05-0.15 s); for the delivered mux, ask the
  editor to offset the music by the same amount.
- The shared 1/f time line, phrase-shaped melody and the curved ritardando are v3 behaviours v4
  keeps; endings are real endings with at least 1.5 s of ring after the name.

## Recipes in brief

| | A `type_short` | B `app_demo` | C `narrated` |
|---|---|---|---|
| Length | 10-20 s | 30-75 s | 30-75 s |
| Tempo | 100-120 from the cards | 104-120 | her band, nearest 120 |
| Chords | Ebmaj9 / Abmaj9 per 2 bars | Ebmaj9 Cm9 Abmaj9 Bb9sus per 2 bars | on her sentence ends; `turn=` to bright |
| Tune | none by default, or whole phrases | 2-bar phrases about half the time | only after her last word |
| Ending | short, quiet logo | sigh, quiet logo | sigh, quiet logo |
| Level | -16.5 (subtle) / -15 LUFS | -16 / -15 | her level by hand (-6 dB), -16.5 |

Narrated: map her words with `films.speech_from_words(words.json, t_from, start_at=1.5)`, give
`voice_mux=dict(path, t_from, start_at)` (no `music_db`: the gap sets it; see Under a narrator). If she speaks into
the name, ask the editor for 1-2 s after her last word; otherwise `ending="short"` and report it.

## The change plan

`changes=[(bar, what, arg)]`: `"in"`/`"out"` (`sustain`, `pulse`, `sub`), `"register"` (k scale
steps), `"pool"`, `"density"`, `"brightness"` (0.7-1.3 on the pad filter), `"echo"`, `"family"`,
`"peak"`. A layer fades over two bars. One change every 8-16 s; under 20 s, none or one.

## Figure, pad and low tools (round 11)

Section fields: `fig_open=True` (the chord figure skips a 7th/9th a semitone from another chord
tone: no D next to E-flat), figure tokens `3^` firmer / `3~` softer and written pitches (`Bb4`,
checked by you against the chord), `fig_shadow=-10` (a clean sine under each figure note),
`low=dict(mask="x.........x.....", voice="sub")` (the sub root on chosen steps, only UNDER a piano
root, never instead of it; `voice="thump"` was rejected with mim C: do not use), `counter_voice="sine"`
(a rare ping). Piece.bed: `pad_range`, `pad_voices`, `pad_span`, `pad_under_tune`, `pad_avoid_figure`,
`pad_want=["D"]` (round 12: a narrator's resting note, held by every pad chord that has it; `src/film_r12_voice.py`).
`src/film_r11_mim.py` B and C are the counter-examples (reference/README.md, the post-mortem).

## Sound switches (engine/options.py)

Order: `Piece.sound`, then `SONGBOOK_SOUND="k=v,..."`, then the style profile (v1 old sound, v2,
v4 the unity defaults), then DEFAULTS. The unity switches: `tune_voice`, `lead_early_ms`,
`shine_all`, `room`, `bowed_eq`, `piano_glue`, `pan_max`; the clear-parts switches (v4 values)
`tune_lift` 0.18, `pad_handover` "clean", `voice_touch` -0.05. Others: `piano` (upright-kw |
vcsl-upright | salamander), `pad_timbre` (saw | triangle), `pad_cutoff`, `pad_sub`, `air_db`
(capped at +1.5), `glue`, `echo`, `voice_cut`, `damper_thump`.

## Owner switches (`recipes.OWNER_V4`; `owner_over={...}` or `SONGBOOK_OWNER="k=v"`)

`pulse` chord | pedal · `swing` straight | gentle · `sustain` pad | ring · `chords` rich | plain ·
`pad_level` -8 | -4 | 0 · `fig_order` circle | cell (pedal pulse) · `narrator_tempo` near120 |
stress · `voice_busy` 3 | 5. These are his to decide by ear; never decide them yourself.

## Hard checks (only these fail a render)

`clipping` (a clipped sample or true peak over -1 dBTP) · `silence` (over a second of nothing
before the name) · `clash` (a semitone or minor ninth held between sustained notes below C5, in a
bar not marked in `Piece.clash_ok`) · `narrator-masked` (a tune note in her range while she
speaks; her voice, as heard, under 3 dB over the music in its worst window; 6 dB for an
untreated voice, `prep="none"`) · `length` (wrong length, the name over 10 ms off,
a non-silent first or last sample, under 1.5 s after the name) · v4 only, round 11: `beat-lost`
(two bars in a row with notes struck but none on a beat) · `chord-lost` (two bars in a row with
fewer than three different heard notes, or no root; a sine sub does not count). Of every v4 piece
in the songbook only r11-mim-c fails these.

## Pitfalls

- **The tune laid on top** (rounds 6-8, the element deck): a fixed three-note cell dropped in by
  bar number over chords not written for it. Write the phrase, then the chords under it.
- **A brighter, separate tune**: shine, its own bus or an early strike on the tune alone make it a
  second instrument. v4 does none of these; do not add them back.
- **Strings as they sound today** own the 2-6 kHz band at a tenth of the energy. They stay out
  until a soft, dark, slow string is rebuilt and approved by ear.
- **Opening the pad's filter for brightness**: at 1500-1800 Hz the saw pad owned 72-81 % of
  2-6 kHz in the worked example (measured). Brightness comes from the piano's shine.
- **Setting a Piece field after the recipe built it**: pass everything as an argument.
- **Anything that differs between two runs**: use the seeded helpers, never `hash()`. Note: held
  strings seed their loop points from the sample's absolute path, so the same piece renders
  differently from another checkout (measured: a v3 piece with held strings differs, one without
  is byte-identical).
- **Novelty quotas, gauges as goals, a tool wrapped to dodge a check**: never.
- **Notes in her breaths, a beat at her syllable rate, a dip on every word**: never.
- **"What GTA VI did"**: nothing about its menu music is published; do not claim it.

## Older pieces

Pieces made before 2026-11-25 render as they were: `style="v1"` (what he heard before round 7),
`"v2"` (rounds 7-8: `film_mim.py`, `film_own.py`, `film_tale.py`), `"v3"` (the recipe rebuild:
`demos.py` recipe examples, the first-shot films `film_shot_*.py`, `auditions.py`). The element
deck's clips came from `elements_review.py` (v3, a pinned copy). Old reports in `out/films/` may
show the old dashboard. The old guide's full text is in git history (this file before 2026-11-25).

## Files (`src/`)

`goodbase.py` (the good base, `start(vary=)`) · `recipes.py` (the recipes, `Brief`, `OWNER_V4`,
tune-led chords, `land_after`) · `unity.py` (the readings) · `musical.py` (the is-it-music
readings and the two faults) · `voicemix.py` (her treatment, the gap, the narrator readings) · `studio.py` (brief, notes, sketch, shelf, deliver) · `bed.py` (the held layer and its
voicing) · `blocks.py` (tune, figure, pulse, endings) · `score.py` (sections, the band) · `mix.py`
(buses, room, glue, bowed EQ) · `engine/options.py` (sound switches and profiles) ·
`engine/sounds.py` (instruments) · `timing.py` · `tune.py` · `motif.py` · `tunebank.py` ·
`dashboard.py` (hard checks; older gauges for v1-v3) · `films.py` · `film_*.py` · `cycles.py`
(retired from the recipes; kept for the older pieces) · `ears*.py` (the listening report on
rendered audio, run by `ears.sh`; its own environment `.ears-venv`, models in
`~/.cache/youcoded-ears`; his verdicts in `ears/labels.json`, the agreement in `ears/calibration.md`).
