"""Round 12, "voice": the narrator and the music designed as ONE job, four times over.

His round-11 words (BOOK-1): "its like the music is aware of the animation, but not of the narrator.
i feel like the two need to be designed to be more complimentary, so "audio engineering" feels like a
single consistent task that built both the composition and the narration". On the narrator
(SCREENS-1/2): "her key/frequency might just be off", and her level was "still too loud".

The passage: the storybook lines "However, recently... something truly wonderful happened. Blinded by
their own hubris, these corporations created a new kind of technology: artificial intelligence."
Four reads of it (no new voice audio: the audition key was refused, round12/voices/voices.json), and
for EACH one a score built around that read, from the good base (goodbase.py):

  voice-current  Lily as the films use her (tightened)           106.5 bpm, E-flat major, rests on D
  voice-1        storyteller, second read (warmest, measured)     104 bpm, C minor, rests on C
  voice-2        storyteller, first read                          103.75 bpm, C minor, rests on C
  voice-3        Lily before our tightening step                  104.5 bpm, E-flat major, rests on D

HOW THE MUSIC IS BUILT AROUND EACH READ (the narrator report's "other direction", round 12):
  key       from where her sentences come to rest (measure_voice.py): the storytellers end on C3,
            so C minor (the brand key's relative minor) with C in every chord she lands on; Lily ends
            on D3, so E-flat major with D (its major 7th) in every chord she lands on. Nothing is
            retuned: every sentence end measured sits within 30 cents of that note (doubt in voice.json).
  register  nothing held where she speaks (her middle 80 %: 133-307 Hz): the pad lives F4-C5
            (349-523 Hz, the base's own pad), the piano's root below 117 Hz. Round 11's pad held
            E-flat 3 (156 Hz) right beside Lily's D3 endings: that is gone.
  tempo     from her pace and phrase lengths (a beat every 2-3 syllables, inside the base's 96-128):
            each read's first sentence is exactly two bars, so the bar line falls just after
            "happened." (0.1-0.3 s), another in the pause after "technology:" and another just after
            "intelligence.". The three untightened reads fit with NO edit; Lily as used needed her two
            pauses lengthened (0.36 s after "happened.", 0.78 s after "technology:"), silence only.
  chords    change only on those bar lines, i.e. at her sentence ends, in her pauses.
  notes     struck only in her pauses: the base's rocking pattern plays in the intro bar, in every
            breath long enough to hold a note, and after her last word; while she speaks only the
            soft pad holds (and the piano notes from her last pause ring on, unstruck).
  tune      the you-co-ded cell after her last word ("Bb4 G5 F5 | Eb5 D5 Eb5"), home.
  voice     voicemix treatment (as round 11), a gentle de-harsh EQ and a fader ride on her softest
            words; the music as close under her as the narrator floor allows (GAPS; it was meant to be
            7 LU, round 11's 10 was "still too loud", but her soft sentence ends forced 11.5-14.5 LU
            under her words). The intro and the bars after her sit 4 dB up (section levels by hand).

Nobody here can hear: everything was decided from her measured phrases, pitches and pauses, the
note list and the readings. Nothing here claims it sounds good.

    render.sh --py film_r12_voice.py prep          # her track and the picture per voice (out/r12-voice/)
    render.sh --notes voice-1                      # (voice-current, voice-1, voice-2, voice-3)
    render.sh --py film_r12_voice.py deliver       # round12/sketches/voice-*.mp4
"""
import json as _json
import os as _os

import numpy as _np

import goodbase as G
import recipes as R
from films import Film, speech_from_words
from motif import write

_HERE = _os.path.dirname(_os.path.abspath(__file__))
WORK = _os.path.normpath(_os.path.join(_HERE, "..", "out", "r12-voice"))
VOICES_DIR = "/home/destin/Documents/youcoded-campaign/round12/voices"
DELIVER = "/home/destin/Documents/youcoded-campaign/round12/sketches"
PICTURE = "/home/destin/Documents/youcoded-campaign/round6/fairytale-book.mp4"   # take1c, rendered
FPS = 30
# WHY 7 LU is where the search starts (round 11 was 10): he answered round 11's level question
# "Still too loud" ("she goes a bit further back"). The hard floor (her worst 1.67 s window at least
# 3 dB over the music in the phone band) decides how far it must move from there (deliver())
GAP_LU = 7.0
# The gaps deliver() found (the smallest from GAP_LU up that keeps her worst window 3.5 dB over the
# music), written here so an ordinary render (render.sh voice-1) measures the clip as delivered
GAPS = {"current": 11.5, "1": 14.5, "2": 14.0, "3": 12.5}
# WHY one loudness for all four clips (review, round 12): they are heard back to back to choose a
# voice, and a clip played 3 dB louder tends to be preferred for that alone. With a plain gain and no
# limiter, voice-current can only reach -19.2 LUFS (her loudest consonant meets the -1 dBTP ceiling),
# so the other three are brought DOWN to that level instead of asking him to turn some clips up
MATCH_LUFS = -19.2

# The picture's anchors in the film (take1c, frames at 30 fps), all on the CURRENT read's clock:
F_START = 628        # 20.933 s: the page starts to turn (the window opens here)
T_WONDERFUL = 24.39  # the warm light starts its sweep on "wonderful" (take1c-time.ts, Q.wonderful)
F_HOLD1 = 768        # a still frame inside the pause after "happened." (motion 0.23, round 10)
F_CORP = 787         # 26.233 s: the corporations at their table, cut on "by"
F_HOLD2 = 994        # a still frame inside the pause after "intelligence." (motion 0.3, round 10)
F_QUILL = 999        # 33.300 s: the quill
F_STILL = 1060       # the quill scene, still, just before the treasure chest (a word she does not say here)

TEXT = ["However,", "recently...", "something truly wonderful happened.", "Blinded by their own hubris,",
        "these corporations created a new kind of technology:", "artificial intelligence."]

# Each read, measured (measure_voice.py, voices.json; phrases are from the audio, not the word list).
#   phrases  [(start, end, text index list)] in the file's own seconds
#   lead     how long before her first word the first bar line falls (the downbeat strike, in silence)
#   inserts  [(file second, seconds of silence)] put into her pauses (none for the untightened reads)
#   wonderful, by: where those words start (Lily as used: the word list the picture was timed to;
#            the others mapped onto their own audio, doubt +-0.15 s, see voice.json)
# Lily rests on D: E-flat major 9 (D its major 7th) while she tells of the wonder, G minor 7 (D its
# fifth; a full G minor chord in the pad, darker) for "Blinded by their own hubris...", A-flat major 7
# sharp 11 (D its raised 11th, the lifted, storybook colour) for "artificial intelligence.", then
# home through B-flat 9 sus. WHY E-flat add9 at the end (not maj9): after her, the tune holds E-flat 5,
# and a pad D5 (asked for while she speaks) would sit a semitone under it
LILY_CHORDS = ["Ebmaj9", "Ebmaj9", "Ebmaj9", "Gm7", "Gm7", "Gm7", "Abmaj7#11", "Bb9sus", "Ebadd9", "Ebadd9"]
VOICES = {
    "current": dict(
        file="lily-film.wav", label="the current narrator (Lily, quick and bright), as the films use her",
        bpm=106.5, lead=0.12, inserts=[(4.72, 0.36), (10.42, 0.78)],
        phrases=[(0.30, 0.72, [0]), (1.08, 1.72, [1]), (2.16, 4.56, [2]), (4.88, 6.70, [3]), (6.98, 10.12, [4]),
                 (10.72, 12.18, [5])],
        wonderful=3.53, by=5.39, rests="D3", eq=((3200.0, -3.5), (7000.0, -2.0)),
        chords=LILY_CHORDS),
    "1": dict(
        file="storyteller-woman-v2.wav", label="the storyteller voice, second read (lower and warmer than Lily)",
        bpm=104.0, lead=0.12, inserts=[],
        phrases=[(0.30, 1.46, [0, 1]), (2.16, 4.64, [2]), (5.58, 7.56, [3]), (7.98, 11.22, [4]), (12.16, 13.82, [5])],
        wonderful=3.40, by=6.17, rests="C3", eq=((3200.0, -2.0), (7000.0, -1.0)),
        # WHY Cm11 (not Cm9) for her: her pitch centre is F3 and her endings C3; Cm11 holds both
        chords=["Cm11", "Cm11", "Cm11", "Abmaj9", "Abmaj9", "Abmaj9", "Fm9", "Ebmaj9", "Cm9", "Cm9"]),
    "2": dict(
        file="storyteller-woman.wav", label="the storyteller voice, first read (warm, a little brighter and faster)",
        bpm=103.75, lead=0.12, inserts=[],
        phrases=[(0.30, 1.50, [0, 1]), (2.16, 4.68, [2]), (5.94, 7.78, [3]), (8.16, 11.42, [4]), (12.30, 13.78, [5])],
        wonderful=3.40, by=6.44, rests="C3", eq=((3200.0, -2.0), (7000.0, -1.0)),
        # WHY Cm9: her centre is G3 and her endings C3, both in Cm9
        chords=["Cm9", "Cm9", "Cm9", "Abmaj9", "Abmaj9", "Abmaj9", "Fm9", "Ebmaj9", "Cm9", "Cm9"]),
    "3": dict(
        file="lily-untightened.wav", label="the current narrator (Lily) before our tightening step: her natural pace and pauses",
        bpm=104.5, lead=0.39, inserts=[],
        phrases=[(0.30, 1.46, [0, 1]), (1.96, 4.26, [2]), (5.14, 7.12, [3]), (7.36, 11.12, [4]), (11.70, 13.56, [5])],
        wonderful=3.24, by=5.79, rests="D3", eq=((3200.0, -3.5), (7000.0, -2.0)),
        chords=LILY_CHORDS),
}
# 1 intro, 2 for the first sentence, 4 for the second (the last after "technology:"), 2 tune, 1 home
# chord left ringing. WHY the tenth bar: the recipe's short ending with no logo lands on a B-flat
# chord (the dominant), which would leave this passage unresolved; the clip ends on bar 10's home
# chord instead (CLIP_BARS) and the recipe's ending is never heard
BODY_BARS = 10
CLIP_BARS = 10
ROCK = "b 2 3 2 4 2 3 2"
LAST = "b - 2 - 3 - - -"     # bar 10: the pattern's first notes, then the chord rings out
# WHY these margins: a note struck less than 0.08 s after her last syllable lands on its tail, and
# one struck within 0.10 s of her next word lands on its first consonant; both are "under her"
AFTER, BEFORE = 0.08, 0.10
AFTER_FILL = 0.50
TUNE = "Bb4/1 G5/1 F5/2 | Eb5/1 D5/1 Eb5/2"


def clip_length(key):
    """The delivered clip: through the end of bar CLIP_BARS (the home chord rings, then fades)."""
    return round(CLIP_BARS * 240.0 / VOICES[key]["bpm"], 3)


def _shift(v, key):
    """A second in her file -> the same moment with the inserted silences (still her file's clock)."""
    return v + sum(s for t, s in VOICES[key]["inserts"] if v >= t)


def timeline(key):
    """Everything on the CLIP's clock (0 = the intro bar's downbeat)."""
    c = VOICES[key]
    bar = 240.0 / c["bpm"]
    start_at = bar - (c["phrases"][0][0] - c["lead"])       # her file second 0 on the clip clock
    clip = lambda v: round(_shift(v, key) + start_at, 4)
    spans = [(clip(a), clip(b), idx) for a, b, idx in c["phrases"]]
    lines = [k * bar for k in range(BODY_BARS + 1)]
    he, ie = spans[[i for i, s in enumerate(spans) if 2 in s[2]][0]][1], spans[-1][1]
    te = spans[-2][1]
    # WHY refuse a bad fit: the whole design is "sentences end on bar lines, chords change in her
    # pauses"; if a number above is edited and that stops being true, the build must say so
    for name, end, k in (("happened.", he, 3), ("technology:", te, 6), ("intelligence.", ie, 7)):
        gap = lines[k] - end
        if gap < AFTER + 0.02:
            raise SystemExit(f"voice-{key}: the bar line after {name!r} is only {gap:.2f} s after her (the downbeat would land on her)")
        nxt = [s[0] for s in spans if s[0] > end]
        if not (0.10 <= gap <= 0.45) and not (name == "technology:" and gap > 0 and nxt and lines[k] < nxt[0] - 0.25):
            raise SystemExit(f"voice-{key}: the bar line after {name!r} is {gap:+.2f} s from her end (want 0.05-0.45)")
        if nxt and lines[k] > nxt[0] - BEFORE:
            raise SystemExit(f"voice-{key}: the bar line after {name!r} falls on her next word")
    return dict(bar=bar, start_at=round(start_at, 4), clip=clip, spans=spans, lines=lines,
                wonderful=clip(c["wonderful"]), by=clip(c["by"]), ends=dict(happened=he, technology=te, intelligence=ie))


def _words(key, tl):
    """Her words on the clip clock: each measured phrase's words spread by syllables inside it (the
    word lists for the storyteller reads are padded by up to 0.7 s, so only the phrases are trusted)."""
    from films import _syllables
    out = []
    for a, b, idx in tl["spans"]:
        ws = " ".join(TEXT[i] for i in idx).split()
        syl = [_syllables(w) for w in ws]
        t, step = a, (b - a) / sum(syl)
        for w, s in zip(ws, syl):
            out.append(dict(w=w, start=round(t, 3), end=round(t + s * step - 0.02, 3)))
            t += s * step
        out[-1]["end"] = round(b, 3)
    d = _os.path.join(WORK, key)
    _os.makedirs(d, exist_ok=True)
    path = _os.path.join(d, "words.json")
    txt = _json.dumps(out, indent=0)
    if not _os.path.exists(path) or open(path).read() != txt:
        with open(path, "w") as f:
            f.write(txt)
    return path


def _figure(tl):
    """The base's rocking pattern, struck ONLY where she is silent: each eighth of each bar keeps its
    note when it falls at least AFTER s after her last syllable and BEFORE s before her next word;
    otherwise the note is not struck (what sounds is the pad, and whatever is still ringing)."""
    st = tl["bar"] / 8
    bars = []
    for k in range(BODY_BARS):
        pat = (LAST if k == BODY_BARS - 1 else ROCK).split()
        toks = []
        for i, tok in enumerate(pat):
            t = tl["lines"][k] + i * st
            # WHY a longer wait for the pattern than for the downbeat (AFTER_FILL): her sentences trail
            # off, and the narrator check found the pattern struck in the half second after her last
            # syllable louder than that syllable; the bar line's root and chord may still come
            # AFTER s after her (the chord change "at her sentence end")
            wait = AFTER if i == 0 else AFTER_FILL
            busy = any(a - BEFORE < t < b + wait for a, b, _ in tl["spans"])
            toks.append("r" if busy and tok != "-" else tok)
        # WHY the bass moved into her breath: when she is speaking over a bar line, the root cannot
        # be struck there; the first free BEAT of that bar (a breath of hers) takes the root instead
        # of its pattern note, so a long sentence is not left with no bass for two bars. Only beats
        # 2 and 3: a root on beat 4 would be struck just before the next bar's new root
        if toks[0] == "r":
            for i in (2, 4):
                if toks[i] not in ("r", "-"):
                    toks[i] = "b"
                    break
        bars.append(" ".join(toks))
    return bars


def _piece(key):
    c = VOICES[key]
    tl = timeline(key)
    bpm = c["bpm"]
    words = _words(key, tl)
    speech = speech_from_words(words, 0.0, start_at=0.0)
    land = R.land_after(BODY_BARS, bpm, "short")
    picture = [(0.0, "the page turns (held)"), (tl["wonderful"], "the light sweeps on 'wonderful'"),
               (tl["by"], "the corporations"), (round(tl["lines"][7] - 0.08, 3), "the quill")]
    brief = R.Brief("narrated", round(land + 2.0, 3), ("storybook", "warm", "hopeful"), "subtle",
                    moments=[(tl["wonderful"], "wonderful")], picture=picture, logo_at=land)
    p = R.narrated(
        f"voice-{key}", round(land + 2.0, 3), land=land, speech=speech, bpm=bpm,
        chords=c["chords"][:1], brief=brief, subtle=True, ending="short", changes=[], seed=12,
        # WHY the cell at bar 8 (global bars count from 1: bar 8 = body bar 7, the first bar after
        # "intelligence."): the narrated rule, the tune only after her last word; the base's own cell
        tune=[(8, write(TUNE, label="the cell, after her last word"))],
        # WHY the chord figure (the base's pattern) and the pad: the pattern is the good base; the
        # pad holds the chord under her with no attacks. Straight, as the base
        owner_over=dict(pulse="chord", swing="straight", sustain="pad"), touch=G.FIG_TOUCH,
        logo="none",
        # WHY "allow" here, and the same check made below on the real chords: the recipe checks the
        # tune against its own placeholder chords (set before ours are put on the bars)
        tune_fit="allow",
        notes=f"round 12 voice-{key}: composed around {c['file']} ({bpm:g} bpm, rests on {c['rests']})",
        # WHY no music_db: the gap sets the music (her treated voice at -16 LUFS, the music GAP_LU under)
        voice_mux=dict(path=_os.path.join(WORK, key, "voice.wav"), t_from=0.0, start_at=0.0, gap_lu=GAPS.get(key, GAP_LU)))
    body = [s for s in p.sections if not getattr(s, "ending", False)]
    figs = _figure(tl)
    k = 0
    for s in body:
        # WHY set on the built sections (as round 11's book and goodbase.start do): the recipe takes
        # one chord per sentence, but here every chord is placed by hand on the bar after her ends
        s.chords = [[ch] for ch in c["chords"][k:k + s.bars]]
        s.figure = figs[k:k + s.bars]
        s.fig_floor = G.REGISTER["base"]
        s.step = 0.5
        # WHY softer in her pauses (0.22, the base 0.30): her sentence ends ("...happened.",
        # "...intelligence.") are 6-10 dB softer than her middle words, and the pattern struck right
        # after them should not jump out past her last syllable. (Measured: this does NOT move the
        # narrator margin; the soft pad against those soft endings sets it, see deliver.) The intro
        # and the tune bars keep the base's touch
        if s.label.startswith("under her"):
            s.fig_touch = G.FIG_TOUCH - 0.08
        else:
            # WHY the intro and the bars after her 4 dB up (-2 against -6 under her, the recipe's
            # "present" level, set by hand per section): the narrator floor fixes how far the pad
            # must sit under her SOFTEST words, and that is 11-15 LU; with one level for the whole
            # clip the music when she is silent sat as far down, and he hears that as "her too loud".
            # The step is at her first word (the bed steps back as she starts) and at the tune after
            # her last word, never on a word inside her lines
            s.level_db = -2.0
        k += s.bars
    if k != BODY_BARS:
        raise SystemExit(f"voice-{key}: the recipe made {k} body bars, the design needs {BODY_BARS}")
    # the tune-in-harmony rule on OUR chords: every tune note held 1.5 beats or more is a chord tone
    import tune as T
    from dsp import note
    for bar_i, held in ((7, "F5"), (8, "Eb5")):
        if note(held) % 12 not in T.CHORD_TONES[c["chords"][bar_i]]:
            raise SystemExit(f"voice-{key}: held {held} over {c['chords'][bar_i]} in body bar {bar_i}")
    # WHY: the point of the key choice. Where she comes to rest (the end of each sentence and of
    # her colon/comma phrases) the chord sounding under her holds that note
    for bar_i in (2, 5, 6):
        if note(c["rests"]) % 12 not in T.CHORD_TONES[c["chords"][bar_i]]:
            raise SystemExit(f"voice-{key}: she rests on {c['rests']} over {c['chords'][bar_i]} (body bar {bar_i})")
    # WHY the base's pad (F4-C5, three notes): it is above her whole range (her middle 80 % tops out
    # at 307 Hz; F4 is 349 Hz), so nothing held sits where she speaks or lands
    # WHY the top raised to E-flat 5 (base: C5): with the top at C5, A-flat major 9 got only two pad
    # notes (A-flat 4, C5): an interval, not a chord, under her longest sentence
    # WHY pad_want: the note she comes to rest on (C for the storytellers, D for Lily) is asked of
    # every pad chord that holds it, so where she lands the same note is sounding, two octaves up
    p.bed = dict(p.bed or {}, **dict(G.PAD, pad_range=("F4", "Eb5"), pad_voices=3, pad_want=[c["rests"][:-1]]))
    # WHY mastered at -18.5 (as round 11's book): under a narrator this is only an intermediate level
    # (the mux sets the music GAP_LU under her); mastering a mostly-held score to -16.5 made the
    # limiter press its few struck notes
    p.loudness = -18.5
    # WHY without "clip": the full render sends pieces to worker processes, and a function cannot be sent
    p.r12 = {k: v for k, v in tl.items() if k != "clip"}
    return p


PIECES = {k: _piece(k) for k in VOICES}
FILMS = [Film(p.name, p, picture=p.brief.picture, copy_to=None) for p in PIECES.values()]


# ------------------------------------------------------------------ her track and the picture

def _biquad(kind, f0, db, q, sr):
    from film_r10_book import _biquad as b
    return b(kind, f0, db, q, sr)


# WHY a fader ride on her soft words (round 12): the narrator check (her worst 1.67 s window at least
# 3 dB over the music, the toolkit's floor for "understood") was set by her softest syllables, the
# trailing ends of her sentences ("...wonderful happened.", "...intelligence."), 6-12 dB under her
# middle words. Measured with only the base treatment, that floor forced the music 11.5-16.5 LU under
# her, round 10's "FAR too loud" level, the opposite of what he asked. A mixer rides a narrator's
# fader up on words that drop away; this does that, on HER track only (never the music), inside her
# measured phrases only (never a breath or a pause), by at most RIDE_DB
RIDE_DB = 6.0


def _ride(v, sr, phrases, floor_below=4.0):
    """Lift her words that fall more than `floor_below` dB under her median speaking level, up to
    RIDE_DB, with a smooth gain (80 ms up, 200 ms down) so no syllable jumps."""
    hop = int(0.01 * sr)
    w = int(0.12 * sr)
    pw = _np.convolve(v * v, _np.ones(w) / w, mode="same")[::hop]
    lv = 10 * _np.log10(pw + 1e-12)
    t = _np.arange(len(lv)) * hop / sr
    inside = _np.zeros(len(lv), bool)
    for a, b_, _ in phrases:
        inside |= (t >= a - 0.02) & (t <= b_ + 0.02)
    med = float(_np.median(lv[inside]))
    want = _np.where(inside, _np.clip((med - floor_below) - lv, 0.0, RIDE_DB), 0.0)
    # WHY nothing lifted far below her: a dip of more than 30 dB is a gap between words, not a word
    want[lv < med - 30] = 0.0
    g = _np.zeros_like(want)
    up, down = _np.exp(-1 / 8.0), _np.exp(-1 / 20.0)
    for i in range(len(want)):
        k = up if want[i] > (g[i - 1] if i else 0.0) else down
        g[i] = k * (g[i - 1] if i else 0.0) + (1 - k) * want[i]
    gs = _np.interp(_np.arange(len(v)) / sr, t, g)
    return v * 10 ** (gs / 20)


def make_voice(key):
    """Her read on the clip clock: silence before, the inserted pauses (silence only), a gentle
    de-harsh EQ. The treatment (voicemix.prep) and her level are applied by the mux."""
    import soundfile as sf
    from scipy.signal import lfilter
    c = VOICES[key]
    tl = timeline(key)
    v, sr = sf.read(_os.path.join(VOICES_DIR, c["file"]), dtype="float64", always_2d=True)
    v = v.mean(axis=1)
    (f1, d1), (f2, d2) = c["eq"]
    for kind, f0, db, q in (("peak", f1, d1, 1.0), ("shelf", f2, d2, 0.7)):
        b, a = _biquad(kind, f0, db, q, sr)
        v = lfilter(b, a, v)
    if RIDE_DB:
        v = _ride(v, sr, c["phrases"])
    parts, last = [_np.zeros(int(round(tl["start_at"] * sr)))], 0
    for t, s in c["inserts"]:
        i = int(round(t * sr))
        parts += [v[last:i], _np.zeros(int(round(s * sr)))]
        last = i
    parts.append(v[last:])
    out = _np.concatenate(parts)
    L = int(round((PIECES[key].length + 1.0) * sr))
    out = _np.concatenate([out, _np.zeros(max(0, L - len(out)))])[:L]
    d = _os.path.join(WORK, key)
    _os.makedirs(d, exist_ok=True)
    path = _os.path.join(d, "voice.wav")
    sf.write(path, out, sr, subtype="PCM_24")
    return path


def picture_plan(key):
    """Holds only (no frame is dropped or sped up): frame 628 held until the page turn must start for
    the light to reach 'wonderful' on her word; 768 held so the corporations cut lands on her 'by';
    994 held so the quill cut lands 0.08 s before the bar line after 'intelligence.' (the music
    just after the picture); 1060 held to the end (the next frames illustrate words she does not say)."""
    tl = timeline(key)
    n = int(round(clip_length(key) * FPS))
    p0 = tl["wonderful"] - (T_WONDERFUL - F_START / FPS)
    h0 = int(round(p0 * FPS))
    h1 = int(round((tl["by"] - 0.017) * FPS)) - h0 - (F_CORP - F_START)
    h2 = int(round((tl["lines"][7] - 0.08) * FPS)) - h0 - h1 - (F_QUILL - F_START)
    if min(h0, h1, h2) < 0:
        raise SystemExit(f"voice-{key}: the picture would need a trim ({h0}, {h1}, {h2} frames)")
    used = h0 + (F_HOLD1 + 1 - F_START) + h1 + (F_HOLD2 - F_HOLD1) + h2 + (F_STILL - F_HOLD2)
    return dict(frames=n, hold_start=h0, hold_happened=h1, hold_intelligence=h2, hold_end=n - used,
                wonderful_at=round((h0 + int(round((T_WONDERFUL * FPS))) - F_START) / FPS, 3),
                corp_cut_at=round((h0 + h1 + F_CORP - F_START) / FPS, 3),
                quill_cut_at=round((h0 + h1 + h2 + F_QUILL - F_START) / FPS, 3))


def make_picture(key):
    import subprocess
    pp = picture_plan(key)
    if pp["hold_end"] < 0:
        raise SystemExit(f"voice-{key}: the clip ends before frame {F_STILL}")
    seg = lambda a, b, hold: (f"[0:v]trim=start_frame={a}:end_frame={b},setpts=PTS-STARTPTS,"
                              f"tpad=stop_mode=clone:stop={hold}")
    fc = (f"[0:v]trim=start_frame={F_START}:end_frame={F_START + 1},setpts=PTS-STARTPTS,"
          f"tpad=stop_mode=clone:stop={pp['hold_start']}[h];"
          f"{seg(F_START + 1, F_HOLD1 + 1, pp['hold_happened'])}[a];"
          f"{seg(F_HOLD1 + 1, F_HOLD2 + 1, pp['hold_intelligence'])}[b];"
          f"{seg(F_HOLD2 + 1, F_STILL + 1, pp['hold_end'])}[c];"
          "[h][a][b][c]concat=n=4:v=1:a=0,fps=30[v]")
    d = _os.path.join(WORK, key)
    _os.makedirs(d, exist_ok=True)
    path = _os.path.join(d, "picture.mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", PICTURE, "-filter_complex", fc, "-map", "[v]",
                    "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", "-frames:v", str(pp["frames"]), path],
                   check=True)
    return path


def deliver(keys=None):
    """voice-<key>.mp4: the piece rendered whole (build.one), her treated voice and the music at the
    gap (voicemix.mux, the mix the narrator checks measure), a plain gain to MATCH_LUFS or the -1 dBTP
    ceiling, whichever is lower (no limiter), over the re-timed picture."""
    import subprocess
    import pyloudnorm as pyln
    import soundfile as sf
    from scipy.signal import resample_poly
    import build
    import voicemix
    _os.makedirs(DELIVER, exist_ok=True)
    rep = {}
    for key in keys or VOICES:
        p = PIECES[key]
        d = _os.path.join(WORK, key)
        wav = _os.path.join(d, "music.wav")
        _, st = build.one(p, path=wav)
        y, sr = sf.read(wav, dtype="float64", always_2d=True)
        # WHY search the gap (not a fixed one): "make sure the voice is not louder than needed to be
        # understood". The toolkit's floor for "understood" is her worst 1.67 s window at least 3 dB
        # over the music in the phone band (a hard check); the smallest gap that keeps 3.5 dB there
        # (0.5 dB of safety) is used, starting from GAP_LU (7: round 11's 10 was "still too loud")
        gap = None
        for g_try in _np.arange(GAP_LU, 20.01, 0.5):
            p.voice_mux = dict(p.voice_mux, gap_lu=float(g_try))
            mg = voicemix.margin(p, y, sr)
            if mg and mg[1] >= 3.5:
                gap = float(g_try)
                break
        if gap is None:
            raise SystemExit(f"voice-{key}: no gap up to 20 LU keeps her 3.5 dB over the music")
        v, g = voicemix.mux(p, y, sr)
        mix = (y * g + v[:len(y)])[:int(round(clip_length(key) * sr))]
        lu = pyln.Meter(sr).integrated_loudness(mix)
        tp0 = 20 * _np.log10(_np.abs(resample_poly(mix, 4, 1, axis=0)).max())
        gain = min(MATCH_LUFS - lu, -1.0 - tp0)
        mix = mix * 10 ** (gain / 20)
        n = len(mix)
        f = int(0.02 * sr)
        mix[:f] *= _np.linspace(0, 1, f)[:, None]
        # WHY a 1.5 s fade: the clip stops inside the home chord's ring (bar 10), not on a cut
        mix[n - int(1.5 * sr):] *= _np.linspace(1, 0, int(1.5 * sr))[:, None] ** 2
        out = _os.path.join(d, "mix.wav")
        sf.write(out, mix, sr, subtype="PCM_24")
        mp4 = _os.path.join(DELIVER, f"voice-{key}.mp4")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", _os.path.join(d, "picture.mp4"), "-i", out,
                        "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k",
                        "-t", f"{clip_length(key):g}", mp4], check=True)
        gv, gm = voicemix.levels(p, y, sr)
        rep[key] = dict(mp4=mp4, gap_lu=gap, lufs=round(float(pyln.Meter(sr).integrated_loudness(mix)), 2),
                        true_peak=round(float(tp0 + gain), 2), voice_gain_db=gv, music_gain_db=gm,
                        margin=voicemix.margin(p, y, sr),
                        # the render's narrator check ran at GAP_LU; it is re-made here at the gap used
                        hard=[(h["id"], bool(h["ok"] if h["id"] != "narrator-masked" else mg[1] >= 3.0)) for h in st["hard"]])
        print(key, rep[key])
    with open(_os.path.join(WORK, "deliver.json"), "w") as fh:
        _json.dump(rep, fh, indent=1, default=float)
    return rep


if __name__ == "__main__":
    import sys
    ks = [a for a in sys.argv[1:] if a in VOICES] or None
    if "prep" in sys.argv:
        for k in ks or VOICES:
            print(make_voice(k), make_picture(k), picture_plan(k))
    if "deliver" in sys.argv:
        deliver(ks)
