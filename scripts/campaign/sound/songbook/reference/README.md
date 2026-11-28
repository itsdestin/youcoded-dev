# The reference shelf

Clips the owner has approved by ear, listed by path (nothing large is copied into git). Read a new
piece's numbers next to theirs with:

```
render.sh <film>            # render first (writes out/films/<film>.json and .wav)
render.sh --shelf <film>    # its unity readings and tone, column by column against the shelf
```

The list and the note-based numbers live in `shelf.json`; audio numbers (tone, level swing,
width) are measured by `--shelf` the same way the review deck measured them
(`src/elements_review.py analyse_file`) and cached in `out/shelf-cache.json`. **Numbers to read,
never targets.** Nobody here can hear; a reading close to the shelf is not "sounds good".

| Clip | Path | Why it is here |
|---|---|---|
| own-r8 | `~/Documents/youcoded-campaign/round8/own-music.mp3` (picture `own-tall.mp4`) | round 8 "Own everything": "among the better ones i've seen so far" |
| pulse-C-swung | `~/Documents/youcoded-campaign/music-review/elements/pulse-lilt.mp3` | E2 C, gently swung: "i realllllly like BOTH c and d" |
| pulse-D-chord | `.../elements/pulse-chord.mp3` | E2 D, the chord-following pulse (the v4 default) |
| busy-C-full | `.../elements/busy-full.mp3` | E3 C: "totally acceptable ... still feels like a single unified song" |
| piano-A-soft | `.../elements/piano-soft.mp3` | E4 A: "ours, soft" (touch 0.28, the v4 default) |
| bright-B-middle | `.../elements/bright-today.mp3` | E5 B: "middle" (the tone the v4 default is matched to) |
| room-B-today | `.../elements/space-today.mp3` | E6 B: "today" |
| chords-B-rich | `.../elements/chords-rich.mp3` | E7 B: "rich" |
| end-B-quiet | `.../elements/end-quiet.mp3` | E11 B (quiet): "prefer b/c to a" |
| end-C-piano | `.../elements/end-piano.mp3` | E11 C (piano only): "prefer b/c to a" |
| fp-hopeful | `scripts/campaign/sound/felt-and-pulse/out/demo-hopeful.wav` (git-ignored; also `~/Documents/youcoded-campaign/music-review/history/h01-felt-and-pulse-hopeful.mp3`) | the identity demo he said yes to; its motif and chords were chosen together |
| fp-playful | `scripts/campaign/sound/felt-and-pulse-playful/ref/demo-playful.wav` | the playful identity demo he said yes to |
| own15-r11 | `~/Documents/youcoded-campaign/round11/sketches/own15-final.mp4` | its first 5 s: "the most good base sound i've heard yet ... nice/hopeful and well composed" (`src/goodbase.py` is those bars) |
| purple-r11 | `~/Documents/youcoded-campaign/round11/sketches/purple-full-music.mp3` | "the music scoring is pretty good!": the base built up from quarters to eighths, the same three parts throughout |
| mim-a-r11 | `~/Documents/youcoded-campaign/round11/sketches/mim-a.mp4` | "okay": the base's pattern and piano bass, but tune phrases that never return |
| **x** mim-b-r11 | `~/Documents/youcoded-campaign/round11/sketches/mim-b.mp4` | COUNTER-EXAMPLE: "truly terrible and discordant, barely qualifies as music" (see the post-mortem) |
| **x** mim-c-r11 | `~/Documents/youcoded-campaign/round11/sketches/mim-c.mp4` | COUNTER-EXAMPLE: the same verdict; fails `beat-lost` and `chord-lost` |

`--shelf` prints counter-examples with an `x` in front: a reading close to one of them is a warning.

## Round 11 post-mortem: why mim B and C were "barely music" (2026-11-28)

Measured from the note lists (`render.sh --notes --log r11-mim-b`) and the delivered audio; nobody
heard anything. Both passed every unity and clear-parts reading (no rubs, notes 95-96 % in key,
clean levels): those readings ask whether the layers clash, not whether there is music.

| | own15 first 5 s (best) | purple (good) | mim A (okay) | mim B | mim C |
|---|---|---|---|---|---|
| bass | piano root, beat 1 | piano root | piano root | sine sub 52-65 Hz, no piano bass | pitch-falling "thump", no piano bass |
| lowest HEARD note is the root | 100 % | 100 % | 100 % | 50 % (worst 4 bars 25 %) | 12 % |
| pattern | rocking eighths, every eighth struck, same each bar | quarters building to the same eighths | the same eighths | skipping 16th-note "2-step", swung | two notes a bar on the off-beats, then shifted half a beat |
| beats with a heard note | 100 % | 96 % | 97 % | 44 % | 53 % (worst 4 bars 19 %) |
| heard notes on the eighth grid | 100 % | 100 % | 100 % | 74 % | 100 % (but off-beats only) |
| what the audio's pitch content does | Bb/Eb/D/F steady, tune on top | top notes change with each chord | follows the chords | C and E-flat on top in all 8 bars whatever the chord | each bar about two notes (G+F 89 % of bar 2) |
| tune in the clip | the cell itself, B-flat UP to G | the cell, then returns | two new shapes | two unrelated shapes; the "cell" played downward (Bb5 G5) | 2 bars of 8 |
| electronics | none | none | none | 26 % of notes (sub, pings) | 50 % (sine shadow, thump) |

**The causes, plainly:**
1. **The chords disappeared.** B and C moved the bass from the piano to a pure low sine (B) or a
   pitch-falling thump (C). A sine under about 130 Hz has no overtones; on a phone or laptop it is
   felt, not heard as a note. So the root of every chord went missing, and what was left (C and
   E-flat in B, two notes in C) sounded the same over every chord: harmony a listener cannot follow.
2. **The beat disappeared.** B's skipping 2-step put a third of its notes between the eighths; C
   struck only off-beats, carried the beat with the thump, then moved the pattern half a beat after
   the payoff, so the beat seemed to jump. Every liked clip strikes every beat with a piano note.
3. **The pattern stopped being a pattern.** The liked pieces repeat one rocking eighth-note figure
   bar after bar until it is familiar. In the clip no bar of B kept the last bar's rhythm (0 %); C used
   5 different rhythms in 8 bars.
4. **No melody.** The tune played half the clip or less, in shapes heard once; B's version of the
   cell ran B-flat DOWN to G, the same letters but another tune to the ear.
5. **Too much changed at once.** B changed pattern, bass, harmony speed, pad sound, swing and added
   electronics in one go; C changed more. Each change was "inside the rules"; together they removed
   everything the listener had to hold on to.
6. **Caused by our instructions.** The brief asked for "heavy inspiration" from two tracks no one
   here can hear; the research (`round11/overmono-notes.md`) found no description of their sound and
   borrowed club-music methods (2-step, chopped vocals, sub bass) from the duo's OTHER work. A
   composer who cannot hear then imitated a style from words: the result had the devices of the
   style without the sound. Measurements passing gave false comfort.

The sine shadow (C) was checked for detuning against the piano: within a few cents at the
resolution available, so detuning is NOT a demonstrated cause. Notes outside the key were not a
cause either (the audio's pitch content 95-96 % in key, more than own15's 91 %; the note lists 100 %).

**What changes after second 5 of own15** (why the rest is less good by comparison): bars 1-2 hold
one chord with the rocking figure and the pad unchanged for 7.5 s, then the cell arrives once. From
bar 4 everything moves every bar: a new chord each bar (3 changes in 5.6 s), the pad re-voiced 4
times, the tune keeps climbing in new shapes (E-flat D E-flat, a semitone step in the top voice over
C minor 9, then F G A-flat to B-flat 5) and never restates the cell, the level rises 1.5 dB and the
touch 15-20 % (a harder, brighter piano), and a 2-beat bar breaks the bar grid before the name.

**What the shelf is not.** It is not a set of moods to copy, and the element clips are 20 s
excerpts that each differ from one base in ONE element (pulse, piano, brightness...): they show a
setting he chose, not a finished piece. Round 8 Own and the Felt and pulse demos are the finished
pieces he liked.

**For contrast (rejected, not on the shelf):** `.../elements/held-strings.mp3` (strings owned
69 % of 1-3 kHz and 100 % of 3-6 kHz: "wayyy too harsh/overpowering"), `.../elements/tune-every-bar.mp3`
(a held F5 on a non-chord tone in 4 of 8 bars: "clash with the underlying base"), the family
sketches (`family-*`: "the different instruments are kinda just doing their own thing").

**Where the note readings come from.** The `readings` in `shelf.json` were measured by the mix
analysis of 2026-11-25 on re-rendered stems and note logs (round 8 Own from commit 22001f1ab, its
envelope matching the delivered file at correlation 1.00; the deck clips from the toolkit's source;
Felt and pulse from its own source with a note log added). A shelf clip with no note readings shows
`-`: only its audio is measured.
