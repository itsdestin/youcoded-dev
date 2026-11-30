"""Round 13, "book": the WHOLE storybook fairytale (take 1c) under the "Storyteller, second read",
the narration and the music built as ONE job, as round 12's approved clip voice-1 was.

His words. Round 11 (BOOK-1): "its like the music is aware of the animation, but not of the
narrator"; book-a and book-b liked "quite a bit", but the voice "a bit too loud/harsh" and the piano
not blending with or supporting her. Round 12: the storyteller's second read chosen, and the music
written around the narrator "yes": every narrated film is built that way. Round 12's honest doubt
(the piano pattern stopping for 13 s under her) is answered here with a very soft steady thread.

THE READ. The full second read, as the voice service delivered it (89.7 s, before our tightening
step: round 12's voice-1 was cut from this same untightened read, so her pace is the one he chose).
Its word timings were RE-DERIVED: the film's take1-words-storyteller.json belongs to a different
read (the "fast" one, 69.4 s, no privacy line), and the service's own timings for this read are off
by up to 1 s at pauses (measured against the audio). Here: her pauses from the audio level
(measure_voice.find_pauses), each matched to its place in the script, and the words inside each
stretch of speech placed from the average of the service's and a local speech recogniser's timings
(faster-whisper small.en, run on this machine; its transcript is word for word the committed script,
and has no "general"). See words().

HOW THE MUSIC IS BUILT AROUND HER (round 12's method, over the whole film):
  key       she rests on C3 at the end of almost every sentence (measured), so every chord under her
            holds C (C minor 11/9, A-flat major 9 / 7#11, F minor 9, B-flat 9 sus, A-flat over
            B-flat), and the pad is asked for C (pad_want); E-flat major only when she is silent
            (the logo lands on it).
  register  the soft pad F4-E-flat 5 sits above her voice (her middle 80 %: C3-D-flat 4); the
            piano's root sits under her; the steady thread is above the pad.
  tempo     103.5 bpm (best_tempo: the least re-timing over the whole read); a half-bar (two beats) intro, then her.
  chords    change only in her pauses, on a half-bar line 0.10-0.45 s after her sentence ends. Where
            no line falls in a pause, the pause is made longer or shorter with SILENCE only (her
            words are never touched, sped up or moved inside a sentence); every edit is listed by
            fit() and reported.
  notes     while she speaks: a very soft steady thread, the piano's root on beat 1 and one high
            chord tone (F5-C6, above the pad) on beat 3 of every bar, about 0.9 attacks a second,
            moving by the nearest note when the chord changes. It never stops, so the music does not
            stop and start around her (round 12's doubt). In her pauses the good base's rocking
            eighths fill the free steps; the half-bar intro and the bars after her are the rocking
            pattern whole.
  tune      the narrated rule: no tune while she speaks; after her last word the piano logo (the
            you-co-ded cell, B-flat up to G, F landing) lands on the name, 0.10 s after the quill
            lands on the cover (the picture's close is moved to meet it: book13 timing file).
  voice     voicemix treatment, a gentle de-harsh EQ, a fader ride on her softest words (round 12),
            and the music as close under her as the narrator floor allows (deliver() searches it).

Nobody here can hear: everything was decided from her measured pauses and pitches, the note list
and the readings. Nothing here claims it sounds good.

    render.sh --py film_r13_book.py words      # her word timings (round13/voices/), checked against the script
    render.sh --py film_r13_book.py fit        # tempo, pause edits, chord plan (printed)
    render.sh --py film_r13_book.py prep       # her edited track + the film's word file and timing file
    render.sh --notes book13
    render.sh --py film_r13_book.py deliver <picture.mp4>    # round13/films/fairytale-book.mp4
"""
import json as _json
import os as _os
import re as _re
import sys as _sys

import numpy as _np

import goodbase as G
import recipes as R
from films import Film, speech_from_words

_HERE = _os.path.dirname(_os.path.abspath(__file__))
_CAMPAIGN = _os.path.normpath(_os.path.join(_HERE, "..", "..", ".."))
WORK = _os.path.normpath(_os.path.join(_HERE, "..", "out", "r13-book"))
VOICES = "/home/destin/Documents/youcoded-campaign/round13/voices"
SRC_MP3 = _os.path.expanduser("~/Videos/youcoded-campaign/voice/round2/storyteller-woman-v2.mp3")
SRC_WAV = _os.path.join(VOICES, "storyteller-v2-full.wav")                 # SRC_MP3 decoded, 48 kHz mono
SERVICE_WORDS = _os.path.join(VOICES, "storyteller-v2-full.service-words.json")   # the service's own timings
ASR_WORDS = _os.path.join(VOICES, "storyteller-v2-full.asr-words.json")         # faster-whisper small.en
WORDS_OUT = _os.path.join(VOICES, "storyteller-v2-full.words.json")             # the re-derived timings
FILM_DIR = _os.path.join(_CAMPAIGN, "film", "src", "round2")
FILM_TIMING = _os.path.join(FILM_DIR, "take1c-book13.json")
DELIVER = "/home/destin/Documents/youcoded-campaign/round13/films"

# WHY 103.5: of 100-108 bpm in quarter steps, the tempo that needs the least silence added or cut
# and puts every chord change nearest 0.25 s after her (best_tempo(); round 12 used 104 for one passage)
BPM = 103.5
# WHY a half-bar intro (round 12 had a whole bar): over a 90 s film every second before her first
# word is a second of a close-up waiting; two beats of the rocking pattern are the opening's
# musical moment, then she starts 0.12 s after beat 3
INTRO_BEATS = 2
LEAD = 0.12
# WHY these: a pause longer than 1.2 s reads as a stall in a story told at her pace (her longest
# are 1.46-1.67 s); one shorter than 0.55 s after a sentence leaves no room for a chord change
CAP, MIN_SENT = 1.20, 0.55
# where the chord change may fall after her sentence end, and the air before her next word
AFTER_END, BEFORE_NEXT = 0.10, 0.28
AFTER, BEFORE, AFTER_FILL = 0.08, 0.10, 0.50      # round 12's margins for struck notes (see _figure)
ROCK = ["b 2 3 2 4 2 3 2", "b 2 3 2 4 3 2 3"]      # the good base's rocking eighths, two bars
GAP_FROM = 8.0
# The gap deliver() found (the smallest from GAP_FROM up that keeps her worst window 3.5 dB over the
# music), written here so an ordinary render (render.sh book13) measures the film as delivered
GAP_FOUND = 11.5
TAIL = 3.6       # seconds of picture after the name: the end card fully built for about 2.6 s

# THE CHORD PLAN, one chord per stretch of her story, changed in the pause after the named word
# (token, which occurrence, chord after it). Every chord holds C, where she comes to rest.
START_CHORD = "Cm11"     # "For more than a decade, a small handful..." (round 12's voice-1 opened on it)
PLAN = [
    ("technology.", 1, "Abmaj9"),        # They decided what your computers could do...
    ("data.", 1, "Fm9"),                 # And we all... we all just accepted it.
    ("it.", 1, "Cm9"),                   # We accepted that we would subscribe to everything...
    ("convenience.", 1, "Cm11"),         # However, recently... (the hush before the turn)
    ("recently...", 1, "Abmaj7#11"),     # something truly wonderful happened. (the page glows)
    ("happened.", 1, "Fm9"),             # Blinded by their own hubris... technology:
    ("technology:", 1, "Abmaj9"),        # artificial intelligence.
    ("intelligence.", 1, "Cm9"),         # A technology they believed... shareholder value.
    ("value.", 1, "Bb9sus"),             # But in their excitement... beyond their own control:
    ("control:", 1, "Abmaj9"),           # a tool that can make software... for anyone who asks.
    ("asks.", 1, "Ab/Bb"),               # And so, for the first time... we get to decide.
    ("decide.", 1, "Fm9"),               # What our computers can do. What it costs. ...our data.
    ("data.", 2, "Abmaj7#11"),           # It's time to free ourselves... of the past.
    ("past.", 1, "Ab/Bb"),               # It's time, at long, long last...
    ("last...", 1, "Bb9sus"),            # to open source everything.  (then the logo on E-flat)
]
# WHY F5-B-flat 5: just above the pad (top E-flat 5), touching it (rule 4, layers interlock); C6
# and up would be the "high ticking" note the songbook warns of under a narrator
THREAD_RANGE = ("F5", "Bb5")


# ------------------------------------------------------------------ her words

_norm = lambda s: _re.sub(r"[^a-z']", "", s.lower())


def _pauses():
    """Her pauses from the audio level (the same detector as measure_voice.py)."""
    import soundfile as sf
    _sys.path.insert(0, _os.path.join(_CAMPAIGN, "voice"))
    from measure_voice import find_pauses
    x, sr = sf.read(SRC_WAV, dtype="float64", always_2d=True)
    p, span = find_pauses(x.mean(axis=1), sr)
    return p, span


def words():
    """The re-derived word timings of the full read, in her file's seconds.
    WHY this mix of sources (checked by hand against her loudness, 10-20 ms steps, round 13): the
    service's word STARTS inside a stretch of speech are right ("truly" 33.04, "wonderful" 33.64,
    "happened." 34.35 s, each within about 0.03 s of the dip before the word), but its word ENDS run
    up to 1 s into her pauses and the first word after a pause is often placed up to 0.8 s off. The
    recogniser's starts drift by up to 0.6 s ("wonderful" 0.18 s early). So: her pauses come from
    the audio; each pause is matched to the script boundary both sources put nearest it; the first
    word after a pause starts where her sound starts; every other word starts where the service
    says; a word ends where the next starts, or where her sound stops before a pause."""
    svc = _json.load(open(SERVICE_WORDS))
    asr = []
    for w in _json.load(open(ASR_WORDS)):
        # the recogniser splits "ever-scarce" into "ever" "-scarce"
        if asr and w["w"].startswith("-"):
            asr[-1] = dict(asr[-1], w=asr[-1]["w"] + w["w"], end=w["end"])
        else:
            asr.append(dict(w))
    if [_norm(w["w"]) for w in svc] != [_norm(w["w"]) for w in asr]:
        raise SystemExit("words: the recogniser's transcript is not the script the service read")
    pauses, (s0, s1) = _pauses()
    n = len(svc)
    est_s = [(a["start"] + b["start"]) / 2 for a, b in zip(svc, asr)]
    est_e = [(a["end"] + b["end"]) / 2 for a, b in zip(svc, asr)]
    # each pause -> the boundary after word i (monotonic, one pause per boundary)
    cuts, last = [], -1
    for p0, p1 in pauses:
        i = min(range(last + 1, n - 1), key=lambda i: abs(est_e[i] - p0) + abs(est_s[i + 1] - p1))
        cuts.append((i, p0, p1))
        last = i
    # stretches of speech between pauses, with their words
    bounds = [(-1, None, s0)] + cuts + [(n - 1, s1, None)]
    out = []
    for (i0, _, a), (i1, b, _) in zip(bounds[:-1], bounds[1:]):
        idx = list(range(i0 + 1, i1 + 1))
        st = [a]
        for j in idx[1:]:
            st.append(min(max(svc[j]["start"], st[-1] + 0.06), b - 0.12))
        for q, j in enumerate(idx):
            end = (st[q + 1] - 0.02) if q + 1 < len(idx) else b
            out.append(dict(w=svc[j]["w"], start=round(st[q], 3), end=round(end, 3)))
    _os.makedirs(VOICES, exist_ok=True)
    with open(WORDS_OUT, "w") as f:
        _json.dump(out, f, indent=0)
    return out, cuts


def script_check(ws):
    """The read against the committed script (takes.md, take 1's narration): word for word, and
    no "general" (the old "artificial general intelligence" line)."""
    said = [_norm(w["w"]) for w in ws]
    if "general" in said:
        raise SystemExit("the read says 'general'")
    return " ".join(w["w"] for w in ws)


# ------------------------------------------------------------------ the fit: tempo, pauses, chords

def _occ(ws, tok, nth):
    k = 0
    for i, w in enumerate(ws):
        if w["w"] == tok:
            k += 1
            if k == nth:
                return i
    raise SystemExit(f"fit: {tok!r} #{nth} is not in her read")


def fit(bpm=BPM, ws=None, cuts=None):
    """Her pauses re-timed (silence only) so every planned chord change has a half-bar line in its
    pause, and the clip clock. Returns the edit and the chord changes in clip seconds."""
    if ws is None:
        ws, cuts = words()
    spb = 60.0 / bpm
    half = 2 * spb
    change_after = {_occ(ws, t, k): c for t, k, c in PLAN}
    # every planned change must sit at a measured pause
    at_pause = {i for i, _, _ in cuts}
    missing = [ws[i]["w"] for i in change_after if i not in at_pause]
    if missing:
        raise SystemExit(f"fit: no measured pause after {missing}")
    first = ws[0]["start"]
    t0 = INTRO_BEATS * spb + LEAD          # her first word on the clip clock
    shift = t0 - first                     # file second -> clip second, grows with each edit
    line_after = lambda e: int(_np.ceil((e + AFTER_END) / half - 1e-9)) * half
    edits, changes = [], []
    last_line = -9.0
    for q, (i, p0, p1) in enumerate(cuts):
        orig = p1 - p0
        end = p0 + shift
        new = min(orig, CAP)
        if i in change_after:
            # the first half-bar line at least AFTER_END after her end; the pause long enough that
            # she starts again at least BEFORE_NEXT after it
            line = line_after(end)
            new = max(new, MIN_SENT, line + BEFORE_NEXT - end)
            changes.append(dict(word=ws[i]["w"], i=i, chord=change_after[i], t=round(line, 3),
                                beat=int(round(line / spb)), after_end=round(line - end, 3)))
            last_line = line
        if q + 1 < len(cuts) and cuts[q + 1][0] in change_after:
            # WHY look one pause ahead (the fit's second pass): the NEXT pause holds a chord change,
            # and where its line falls after her sentence end depends on where that sentence
            # starts, i.e. on THIS pause. Nudge this pause (at most 0.35 s either way, never under
            # 0.30 s, never so short that she starts again before the last change's line + air) so
            # the next change lands about 0.25 s after her, instead of up to a beat later
            nxt_end0 = cuts[q + 1][1] + shift          # her next end if this pause is left at `new`
            # WHY only after punctuation, and less after a comma: a pause stretched in the middle of
            # a clause ("corporations have | dictated") changes what she says; after a comma 0.2 s
            # more is still a comma, after a full stop or colon up to 0.35 s
            w = ws[i]["w"]
            up = 0.35 if w.endswith((".", ":", "...")) else (0.20 if w.endswith(",") else 0.0)
            lo = max(-0.35 if up else 0.0, 0.30 - new, (last_line + BEFORE_NEXT) - (p1 + shift) - (new - orig))
            best = (9.0, 0.0)
            for d in _np.arange(min(lo, up), up + 0.0001, 0.01):
                e2 = nxt_end0 + (new - orig) + d
                score = abs(line_after(e2) - e2 - 0.25) * 2 + abs(d)
                if score < best[0]:
                    best = (score, float(d))
            new = new + best[1]
        edits.append(dict(i=i, word=ws[i]["w"], at=p0, orig=round(orig, 3), new=round(new, 3)))
        shift += new - orig
    return dict(bpm=bpm, spb=spb, t0=t0, edits=edits, changes=changes,
                moved=round(sum(abs(e["new"] - e["orig"]) for e in edits), 3))


def best_tempo(lo=100.0, hi=108.0):
    """The tempo (quarter-bpm steps) that needs the least re-timing of her pauses."""
    ws, cuts = words()
    tries = [fit(b, ws, cuts) for b in _np.arange(lo, hi + 1e-9, 0.25)]
    # WHY this score: the least silence added or cut, and every change close to 0.25 s after her
    for f in tries:
        f["score"] = round(f["moved"] + 2 * sum(abs(c["after_end"] - 0.25) for c in f["changes"]), 3)
    return sorted(tries, key=lambda f: f["score"])[:6]


def clip_map(f, ws=None, cuts=None):
    """A function: her file second -> the clip second, after the pause edits."""
    if ws is None:
        ws, cuts = words()
    first = ws[0]["start"]
    pts = []      # (file second where a pause starts, its end, shift before, shift after)
    shift = f["t0"] - first
    for e, (i, p0, p1) in zip(f["edits"], cuts):
        pts.append((p0, p1, shift, shift + e["new"] - e["orig"]))
        shift += e["new"] - e["orig"]
    s_first = f["t0"] - first

    def m(x):
        s = s_first
        for p0, p1, sb, sa in pts:
            if x >= p1:
                s = sa
            elif x > p0:
                # inside a pause: the pause is scaled (its first and last halves kept)
                frac = (x - p0) / (p1 - p0)
                return p0 + sb + frac * ((p1 - p0) + (sa - sb))
        return x + s
    return m


def timeline():
    ws, cuts = words()
    f = fit(BPM, ws, cuts)
    m = clip_map(f, ws, cuts)
    cw = [dict(w=w["w"], start=round(m(w["start"]), 3), end=round(m(w["end"]), 3)) for w in ws]
    # her speech as heard: the stretches between pauses, on the clip clock
    pauses = [(m(p0), m(p0) + e["new"]) for e, (i, p0, p1) in zip(f["edits"], cuts)]
    a = cw[0]["start"]
    spans = []
    for p0, p1 in pauses:
        spans.append((a, p0))
        a = p1
    spans.append((a, cw[-1]["end"]))
    spb = f["spb"]
    her_end = cw[-1]["end"]
    # the name: the logo's first pick-up (one beat before it) at least 0.20 s after her last
    # syllable; land = (4n + 2) beats for n body bars and the short ending.
    # WHY 0.20 (first fit used 0.25): the name can only land once a bar (2.3 s), and at 0.25 her
    # last word ended 0.03 s too late for the earlier bar, which left the open book waiting 3 s
    # after "everything." for the music; 0.20 s is still well clear of her last syllable (round
    # 12's margin for a note after her was 0.08 s)
    n = int(_np.ceil(((her_end + 0.20 + spb) / spb - 2) / 4 - 1e-9))
    land = (4 * n + 2) * spb
    return dict(f=f, words=cw, spans=spans, n=n, land=round(land, 3), her_end=her_end,
                length=round(land + TAIL, 3))


# ------------------------------------------------------------------ the piece

def _chords_per_bar(tl):
    """Per body bar: [chord] or [first half, second half], from START_CHORD and the changes."""
    n = tl["n"]
    halves = [START_CHORD] * (2 * n)
    for c in tl["f"]["changes"]:
        h = c["beat"] // 2
        for k in range(h, 2 * n):
            halves[k] = c["chord"]
    return [[halves[2 * b]] if halves[2 * b] == halves[2 * b + 1] else [halves[2 * b], halves[2 * b + 1]]
            for b in range(n)]


def _thread(chord_bars):
    """The steady thread's high note per bar (sounding on beat 3): a tone of the chord on beat 3,
    in F5-C6, the nearest to the last one (a held line that moves only when the chord makes it)."""
    import tune as T
    from dsp import note
    lo, hi = note(THREAD_RANGE[0]), note(THREAD_RANGE[1])
    names = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"]
    prev, prev_ch, out = note("Bb5"), None, []
    for cb in chord_bars:
        ch = cb[-1]
        tones = T.CHORD_TONES[ch]
        cand = [m for m in range(lo, hi + 1) if m % 12 in tones
                # WHY no note a semitone from another tone of the chord (fig_open's rule): a struck
                # A-flat over the G of A-flat major 7 #11 rubs; plain chord tones only
                and not any((m + d) % 12 in tones for d in (-1, 1))] or \
            [m for m in range(lo, hi + 1) if m % 12 in tones]       # (A-flat major 7 #11 has no such note here)
        if ch != prev_ch:
            # WHY a step at every chord change (and stillness between): held on the nearest note,
            # the first plan sat on C6 for 33 bars, a bell tolling the same note under her for a
            # minute. Moving by the nearest OTHER chord tone (a step or third) when the chord
            # changes makes it a slow line that follows the harmony, never a tune of its own
            moved = [m for m in cand if m != prev and abs(m - prev) <= 4]
            m = min(moved or cand, key=lambda x: (abs(x - prev), x))
        else:
            m = prev
        out.append(f"{names[m % 12]}{m // 12 - 1}")
        prev, prev_ch = m, ch
    return out


def _figure(tl, chord_bars):
    """Per bar, eight eighths. Where she is silent (AFTER_FILL after her, BEFORE before her next
    word), the good base's rocking eighths; under her words, the thread: the root on beat 1 and the
    high note on beat 3, softer (~), every bar; the intro and the bars after her, the rock whole."""
    spb = tl["f"]["spb"]
    st = spb / 2
    spans = tl["spans"]
    thread = _thread(chord_bars)
    bars = []
    for k in range(tl["n"]):
        rock = ROCK[k % 2].split()
        toks = []
        for i, tok in enumerate(rock):
            t = k * 4 * spb + i * st
            wait = AFTER if i == 0 else AFTER_FILL
            busy = any(a - BEFORE < t < b + wait for a, b in spans)
            if not busy:
                toks.append(tok)
            elif i == 0:
                toks.append("b")          # the root, every bar, struck under her too (softly: voice_touch)
            elif i == 4:
                toks.append(thread[k] + "~")
            else:
                toks.append("r")
        bars.append(" ".join(toks))
    return bars, thread


def _piece():
    tl = timeline()
    bpm = BPM
    _os.makedirs(WORK, exist_ok=True)
    wpath = _os.path.join(WORK, "words.json")
    txt = _json.dumps(tl["words"], indent=0)
    if not _os.path.exists(wpath) or open(wpath).read() != txt:
        with open(wpath, "w") as f:
            f.write(txt)
    speech = speech_from_words(wpath, 0.0, start_at=0.0)
    land = tl["land"]
    wonderful = next(w["start"] for w in tl["words"] if w["w"] == "wonderful")
    brief = R.Brief("narrated", tl["length"], ("storybook", "warm", "hopeful"), "subtle",
                    moments=[(wonderful, "wonderful")], picture=[(0.0, "the hat, close"), (wonderful, "the page glows")],
                    logo_at=land)
    chord_bars = _chords_per_bar(tl)
    p = R.narrated(
        "book13", tl["length"], land=land, speech=speech, bpm=bpm, chords=[START_CHORD], brief=brief,
        subtle=True, ending="short", changes=[], seed=13, tune=[],
        # WHY the chord figure and the pad, straight: the good base's pattern and its held pad
        owner_over=dict(pulse="chord", swing="straight", sustain="pad"), touch=G.FIG_TOUCH,
        # WHY the piano logo (not "quiet"): the quiet logo adds a bowed swell, and strings stay out
        logo="piano", tune_fit="allow",
        notes=f"round 13 book: the whole fairytale around the storyteller's second read ({bpm:g} bpm, rests on C)",
        voice_mux=dict(path=_os.path.join(WORK, "voice.wav"), t_from=0.0, start_at=0.0, gap_lu=GAP_FOUND))
    body = [s for s in p.sections if not getattr(s, "ending", False)]
    figs, thread = _figure(tl, chord_bars)
    k = 0
    for s in body:
        s.chords = chord_bars[k:k + s.bars]
        s.figure = figs[k:k + s.bars]
        s.fig_floor = G.REGISTER["base"]
        s.step = 0.5
        if s.label.startswith("under her"):
            # WHY softer under her (round 12's 0.22): the fills right after her soft sentence ends
            # must not jump out past her last syllable; the thread is a further 0.8 (the "~")
            s.fig_touch = G.FIG_TOUCH - 0.08
        else:
            # WHY the half-bar intro and the bars after her 4 dB up (round 12): when she is silent
            # the music comes forward; never on a word inside her lines
            s.level_db = -2.0
        k += s.bars
    if k != tl["n"]:
        raise SystemExit(f"book13: the recipe made {k} body bars, the plan needs {tl['n']}")
    for s in p.sections:
        if getattr(s, "ending", False):
            # WHY "after" and 1 s (round 13 fresh review): the ending section (the logo, she is
            # silent) plays 6 dB over the body, and the default 3 s ramp is centred on its line, so the
            # music rose from 88.9 s, under "to open source everything."; now the rise starts on the
            # line (0.37 s before her last syllable ends) and is fully up by the logo's landing
            s.ramp_at, s.ramp = "after", 1.0
    # WHY (same review): the short ending's held chord (B-flat 1, E-flat 3, A-flat 3) fell on the
    # ending bar's first beat, 0.37 s before she finishes "everything."; one beat later it is struck
    # with the logo's first pick-up note, 0.21 s after her (blocks.py, ending_chord_at)
    p.ending_chord_at = 1.0
    import tune as T
    from dsp import note
    # WHY: the point of the key choice; every chord she ends a sentence over holds C
    for c in tl["f"]["changes"]:
        b = c["beat"] / 4.0
        before = chord_bars[int((c["beat"] - 1) // 4)][-1 if (c["beat"] - 1) % 4 >= 2 else 0]
        if 0 not in T.CHORD_TONES[before]:
            raise SystemExit(f"book13: she rests on C over {before} before beat {b}")
    p.bed = dict(p.bed or {}, **dict(G.PAD, pad_range=("F4", "Eb5"), pad_voices=3, pad_want=["C"]))
    p.loudness = -18.5
    p.r13 = dict(changes=tl["f"]["changes"], land=land, n=tl["n"], length=tl["length"], thread=thread)
    return p


PIECE = _piece()
FILM = Film("book13", PIECE, picture=PIECE.brief.picture, copy_to=None)


# ------------------------------------------------------------------ her track, the film's timing

def _biquad(kind, f0, db, q, sr):
    from film_r10_book import _biquad as b
    return b(kind, f0, db, q, sr)


EQ = ((3200.0, -2.0), (7000.0, -1.0))    # round 12's de-harsh EQ for this voice
RIDE_DB = 6.0


def _ride(v, sr, phrases, floor_below=4.0):
    """Round 12's fader ride (film_r12_voice._ride, copied: importing that file builds its four
    pieces): her words more than `floor_below` dB under her median lifted, up to RIDE_DB, smoothly,
    inside her phrases only."""
    hop = int(0.01 * sr)
    w = int(0.12 * sr)
    pw = _np.convolve(v * v, _np.ones(w) / w, mode="same")[::hop]
    lv = 10 * _np.log10(pw + 1e-12)
    t = _np.arange(len(lv)) * hop / sr
    inside = _np.zeros(len(lv), bool)
    for a, b_ in phrases:
        inside |= (t >= a - 0.02) & (t <= b_ + 0.02)
    med = float(_np.median(lv[inside]))
    want = _np.where(inside, _np.clip((med - floor_below) - lv, 0.0, RIDE_DB), 0.0)
    want[lv < med - 30] = 0.0
    g = _np.zeros_like(want)
    up, down = _np.exp(-1 / 8.0), _np.exp(-1 / 20.0)
    for i in range(len(want)):
        k = up if want[i] > (g[i - 1] if i else 0.0) else down
        g[i] = k * (g[i - 1] if i else 0.0) + (1 - k) * want[i]
    gs = _np.interp(_np.arange(len(v)) / sr, t, g)
    return v * 10 ** (gs / 20)


def make_voice():
    """Her read on the clip clock: the half-bar of silence before her, every pause re-timed by
    keeping its first and last halves and cutting or adding silence in its middle (12 ms fades),
    the de-harsh EQ and the ride. Her words are never cut, moved inside a sentence or sped up."""
    import soundfile as sf
    from scipy.signal import lfilter
    ws, cuts = words()
    f = fit(BPM, ws, cuts)
    v, sr = sf.read(SRC_WAV, dtype="float64", always_2d=True)
    v = v.mean(axis=1)
    for kind, (f0, db), q in (("peak", EQ[0], 1.0), ("shelf", EQ[1], 0.7)):
        b, a = _biquad(kind, f0, db, q, sr)
        v = lfilter(b, a, v)
    pauses, (s0, s1) = _pauses()
    phrases = [(s0, cuts[0][1])] + [(c[2], d[1]) for c, d in zip(cuts[:-1], cuts[1:])] + [(cuts[-1][2], s1)]
    if RIDE_DB:
        v = _ride(v, sr, phrases)
    fade = int(0.012 * sr)
    first = int(round((ws[0]["start"] - 0.10) * sr))        # keep 0.1 s of her lead-in breath
    parts = [_np.zeros(int(round((f["t0"] - 0.10) * sr)))]
    pos = first
    for e, (i, p0, p1) in zip(f["edits"], cuts):
        mid = (p0 + p1) / 2
        keep = min(e["new"], e["orig"]) / 2
        a, b = int(round((mid - (p1 - p0) / 2 + keep) * sr)), int(round((mid + (p1 - p0) / 2 - keep) * sr))
        seg = v[pos:a].copy()
        seg[-fade:] *= _np.linspace(1, 0, fade)
        parts.append(seg)
        extra = e["new"] - 2 * keep
        parts.append(_np.zeros(max(0, int(round(extra * sr)))))
        pos = b
        v[pos:pos + fade] *= _np.linspace(0, 1, fade)
    parts.append(v[pos:])
    out = _np.concatenate(parts)
    L = int(round((PIECE.length + 1.0) * sr))
    out = _np.concatenate([out, _np.zeros(max(0, L - len(out)))])[:L]
    _os.makedirs(WORK, exist_ok=True)
    path = _os.path.join(WORK, "voice.wav")
    sf.write(path, out, sr, subtype="PCM_24")
    return path


def film_timing():
    """The film's word file on the clip clock and its length, read by take1c (book13 entry).
    closeDelay: how much later the book closes than take1c's own rule (her last word + 0.42 s), so
    the quill lands on the cover 0.10 s BEFORE the logo's F (the music just after the picture)."""
    tl = timeline()
    ev = [w for w in tl["words"] if w["w"].startswith("everything")][-1]
    # take1c-time.ts: close = everything2 + 0.42; SHUT = close + CLOSE_DUR (0.8); LAND = SHUT + 0.22
    quill_lands = ev["start"] + 0.42 + 0.8 + 0.22
    delay = round(tl["land"] - 0.10 - quill_lands, 3)
    d = dict(note="round 13 book: storyteller second read, re-timed for the score (film_r13_book.py)",
             length=tl["length"], closeDelay=delay, land=tl["land"], words=tl["words"])
    with open(FILM_TIMING, "w") as fh:
        _json.dump(d, fh, indent=0)
    return FILM_TIMING, delay


def deliver(picture):
    """fairytale-book.mp4: the piece rendered whole, her treated voice and the music at the smallest
    gap that keeps her worst window 3.5 dB over the music (voicemix), a plain gain to -16 LUFS or the
    -1 dBTP ceiling, whichever is lower (no limiter), over the rendered (muted) picture."""
    import subprocess
    import pyloudnorm as pyln
    import soundfile as sf
    from scipy.signal import resample_poly
    import build
    import voicemix
    _os.makedirs(DELIVER, exist_ok=True)
    p = PIECE
    wav = _os.path.join(WORK, "music.wav")
    _, st = build.one(p, path=wav)
    y, sr = sf.read(wav, dtype="float64", always_2d=True)
    gap = None
    for g_try in _np.arange(GAP_FROM, 20.01, 0.5):
        p.voice_mux = dict(p.voice_mux, gap_lu=float(g_try))
        mg = voicemix.margin(p, y, sr)
        if mg and mg[1] >= 3.5:
            gap = float(g_try)
            break
    if gap is None:
        raise SystemExit("book13: no gap up to 20 LU keeps her 3.5 dB over the music")
    v, g = voicemix.mux(p, y, sr)
    mix = (y * g + v[:len(y)])[:int(round(p.length * sr))]
    lu = pyln.Meter(sr).integrated_loudness(mix)
    tp0 = 20 * _np.log10(_np.abs(resample_poly(mix, 4, 1, axis=0)).max())
    gain = min(-16.0 - lu, -1.0 - tp0)
    mix = mix * 10 ** (gain / 20)
    n = len(mix)
    f = int(0.02 * sr)
    mix[:f] *= _np.linspace(0, 1, f)[:, None]
    mix[n - int(1.0 * sr):] *= _np.linspace(1, 0, int(1.0 * sr))[:, None] ** 2
    out = _os.path.join(WORK, "mix.wav")
    sf.write(out, mix, sr, subtype="PCM_24")
    mp4 = _os.path.join(DELIVER, "fairytale-book.mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", picture, "-i", out, "-map", "0:v", "-map", "1:a",
                    "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-t", f"{p.length:g}", mp4], check=True)
    gv, gm = voicemix.levels(p, y, sr)
    rep = dict(mp4=mp4, gap_lu=gap, lufs=round(float(pyln.Meter(sr).integrated_loudness(mix)), 2),
               true_peak=round(float(tp0 + gain), 2), voice_gain_db=gv, music_gain_db=gm,
               margin=voicemix.margin(p, y, sr),
               hard=[(h["id"], bool(h["ok"] if h["id"] != "narrator-masked" else mg[1] >= 3.0)) for h in st["hard"]])
    with open(_os.path.join(WORK, "deliver.json"), "w") as fh:
        _json.dump(rep, fh, indent=1, default=float)
    print(rep)
    return rep


if __name__ == "__main__":
    a = _sys.argv[1:]
    if "words" in a:
        ws, cuts = words()
        print(script_check(ws))
        print(len(ws), "words;", len(cuts), "pauses")
    if "fit" in a:
        for f in best_tempo():
            print(f["bpm"], "moved", f["moved"], "score", f["score"])
        f = fit()
        for e in f["edits"]:
            if abs(e["new"] - e["orig"]) > 0.005:
                print(f"  after {e['word']!r:16} {e['orig']:.2f} -> {e['new']:.2f} s")
        for c in f["changes"]:
            print(f"  {c['word']!r:16} -> {c['chord']:10} at {c['t']:.2f} s (beat {c['beat']}), {c['after_end']:.2f} s after her")
        tl = timeline()
        print("bars", tl["n"], "land", tl["land"], "her end", tl["her_end"], "length", tl["length"])
        print("thread", PIECE.r13["thread"])
    if "prep" in a:
        print(make_voice(), film_timing())
    if "deliver" in a:
        deliver(a[a.index("deliver") + 1])
