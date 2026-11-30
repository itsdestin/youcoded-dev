"""Round 13, "screens": the whole fairytale (take 1, the wall-of-screens picture, src/round2/take1b*.tsx),
near-final, with the narrator he chose and the music built around her read as ONE job.

HIS WORDS (round 12, campaign-music-12 answers): VOICE-1 "story-2" (the storyteller, second read, the
untightened recording: round 12's voice-1 used her natural pace and pauses); VOICE-2 "yes" (music
written around the narrator works: every narrated film is built that way); NEXT-1: "nothing is finished
until we have decent near-final drafts of everything". Standing: the narrator has repeatedly been "too
loud"/"harsh" against the music; one piece of music, not layers; GTA VI menu music as the gold standard
("subtle and engaging ... easy to listen to indefinitely").

WHAT IS NEW AGAINST ROUND 12's voice-1 (the approved 23-second clip; film_r12_voice.py):
  length    the whole read (89.7 s of her), not one passage.
  her read  untightened (natural pace, no speed-up): the tightened copy (storyteller-woman-v2-tight) is
            10 % faster with pauses capped at 0.5 s, which is the "too fast/harsh" treatment he rejected
            in Lily. Her pauses at her sentence ends and colons are re-set (silence only: added or taken out
            of the middle of the pause, her words and breaths untouched) so that every one of those ends
            falls 0.12-0.45 s before a bar line or a half-bar of the music. Other pauses stay as she read them.
  the thread  round 12's honest doubt was that the piano stopped for 13 s under her; over 90 s that would
            feel like music that stops and starts. So under her words the piano keeps ONE very soft,
            steady thing going: the chord's low root (C2, A-flat 2, F2, B-flat 1: all under her lowest
            pitch, C3) struck on beat 1 of every bar and held, the good base's own bass, about 0.43 notes a
            second. (First tried on beats 1 and 3: the listening check put that version's deep-bass share at
            0.13-0.19, liked clips 0.02-0.03, and it sat under round 12's voice-1 on predicted enjoyment;
            a root struck twice a bar is also close to the "low pulse" he ruled out.) The base's rocking
            pattern still plays only in her pauses, as round 12. The soft pad holds the chord above her
            (F4-E-flat 5) throughout.
  key       she comes to rest on C3 at 29 of her 31 phrase ends (measured; the other two on E-flat 3 and
            D3), so the music is in C minor and EVERY chord sounding while she speaks holds C (the pad asks
            for it, two octaves above her). E-flat major (no C) is kept back for the name: the first and
            only time the home chord sounds is the logo.

Nobody here can hear: every choice was made from her measured pitches, pauses and pace, the note list
and the readings. Nothing here claims the result sounds good.

    render.sh --py film_r13_screens.py prep       # her track, word times, the picture's timing file
    render.sh --notes r13-screens                 # the notes bar by bar and the readings
    render.sh --py film_r13_screens.py deliver    # round13/films/fairytale-screens.mp4 (+ screens.json facts)
"""
import difflib as _difflib
import json as _json
import os as _os
import re as _re
import subprocess as _sp

import numpy as _np

import goodbase as G
import recipes as R
from films import Film, speech_from_words

_HERE = _os.path.dirname(_os.path.abspath(__file__))
REPO = _os.path.normpath(_os.path.join(_HERE, "..", "..", "..", "..", ".."))
FILM_DIR = _os.path.join(REPO, "scripts", "campaign", "film")
WORK = _os.path.normpath(_os.path.join(_HERE, "..", "out", "r13-screens"))
VOICES = "/home/destin/Documents/youcoded-campaign/round13/voices"
SRC = _os.path.join(VOICES, "storyteller-v2-full.wav")                 # her untightened read, decoded (48 kHz)
SERVICE_WORDS = _os.path.join(VOICES, "storyteller-v2-full.service-words.json")   # the script's words, the service's times
ASR_WORDS = _os.path.join(VOICES, "storyteller-v2-full.asr-words.json")  # what a speech recogniser heard (times from audio)
OUT_DIR = "/home/destin/Documents/youcoded-campaign/round13/films"
FILM_WORDS = _os.path.join(FILM_DIR, "src", "round2", "take1-words-storyteller-v2.json")
FILM_TIMING = _os.path.join(FILM_DIR, "src", "round2", "take1b-timing.json")
FILM_AUDIO = _os.path.join(FILM_DIR, "public", "audio", "fairytale-screens-r13.wav")
TAKES = _os.path.join(REPO, "docs", "active", "design", "2026-11-19-campaign-round2", "takes.md")
FPS = 30

# WHY 104 bpm (round 12's voice-1, approved, for this same read): a beat every 2-3 of her syllables at
# her 4.4 syllables a second, inside the good base's 96-128. One of the two allowed changes from the base
# (tempo); the other is density (the pattern only in her pauses, the thread under her)
BPM = 104.0
BAR = 240.0 / BPM
INTRO_BARS = 1
# Where her chunks end (the word before the pause). WHY these: her sentence ends, plus the three colons
# ("technology:", "treasure:", "control:") where she makes a real pause before the payoff word, and
# "decide." (her shortest sentence-end pause, 0.74 s, but a full stop before "What our computers can do").
# "all," (1.04 s, the ellipsis in "And we all... we all") is NOT one: mid-sentence, kept as she read it
BOUNDS = ["technology.", "data.", "it.", "convenience.", "happened.", "technology:", "intelligence.",
          "treasure:", "value.", "control:", "asks.", "decide.", "data.", "past."]
COLONS = {"technology:", "treasure:", "control:", "decide."}
# the chord in force WHILE she speaks each chunk (it changes on the grid line just after the chunk
# before ends). WHY every one holds C: see "key" above. The arc: C minor's family for the problem
# (lines 1-3), the lifted A-flat major 7 sharp 11 for "something truly wonderful happened", darker F minor
# for their hubris and "shareholder value", the suspended A-flat over B-flat for "beyond their own
# control", then brighter (A-flat major 9, B-flat 9 sus) towards the end and E-flat only on the name
CHUNK_CHORDS = ["Cm11", "Abmaj9", "Fm9", "Cm9", "Abmaj7#11", "Fm9", "Abmaj9", "Cm11", "Fm9", "Ab/Bb",
                "Abmaj9", "Cm9", "Abmaj9", "Abmaj7#11", "Bb9sus"]
INTRO_CHORD = "Cm11"
# her pause lengths may move inside these (s). WHY: sentence ends 0.75-1.9 (the narrator spec's 0.7-1.0
# with room for one more beat), colons tighter (a colon held 1.4 s "may feel staged", round 12's doubt)
PAUSE_SENT = (0.75, 1.9)
PAUSE_COLON = (0.6, 1.4)
# her end must fall this far before the grid line (s). WHY (round 12): a downbeat less than 0.08 s after
# her last syllable lands on its tail; 0.45 is still heard as "the chord changes as she finishes"
END_EARLY = (0.12, 0.45)
END_TARGET = 0.25
ROCK = "b 2 3 2 4 2 3 2"
AFTER, BEFORE, AFTER_FILL = 0.08, 0.10, 0.50     # as round 12 (film_r12_voice.py), same reasons
THREAD_BEATS = (0,)                              # eighth-note steps of the thread under her: beat 1 (see the docstring)
# WHY 1.0 s of picture after the card arrives before the music's name (and 3.0 s after it to the end):
# the card fades in over 0.3 s (take1b END_X); the name is fully seen at about +0.13 s, and the music
# lands about 0.08 s after that (SONGBOOK: the music just after the picture, 0.05-0.15 s)
CARD_BEFORE_LAND = 0.21
TAIL_AFTER_LAND = 3.0
GAP_LU = 7.0
GAP = 13.5           # the gap deliver() found (written here so an ordinary render measures the film as delivered)
TARGET_LUFS = -16.0  # the delivered film's loudness (plain gain; lowered if her peaks meet -1 dBTP)
EQ = ((3200.0, -2.0), (7000.0, -1.0))     # round 12's de-harsh for this voice
RIDE_DB = 6.0


# ------------------------------------------------------------------ her read, measured

def _norm(s):
    return _re.sub(r"[^a-z']", "", s.lower())


def _load():
    import soundfile as sf
    x, sr = sf.read(SRC, dtype="float64", always_2d=True)
    return x.mean(axis=1), sr


def _frames(x, sr, hop=0.01, win=0.03):
    n, h = int(win * sr), int(hop * sr)
    idx = _np.arange(0, len(x) - n, h)
    rms = _np.sqrt(_np.array([_np.mean(x[i:i + n] ** 2) for i in idx]) + 1e-18)
    return (idx + n / 2) / sr, 20 * _np.log10(rms)


def heard(x, sr):
    """(times, True where her voice sounds) at 10 ms. WHY 32 dB under her loud speech (p95): the same rule
    as measure_voice.find_pauses, which round 12's phrases came from."""
    t, db = _frames(x, sr)
    return t, db > _np.percentile(db, 95) - 32.0


def script_words():
    """The committed script (takes.md, take 1's quoted lines), as words."""
    txt, on = [], False
    for line in open(TAKES, encoding="utf-8"):
        if line.startswith("## Take 1"):
            on = True
            continue
        if on and line.startswith("## "):
            break
        if on and line.startswith(">"):
            txt.append(line[1:].strip())
    return " ".join(txt).split()


def words_on_source():
    """The script's words with times from the AUDIO: the service's word list (its text is the script) aligned
    to what a speech recogniser heard (faster-whisper small.en, run locally; its times come from the audio),
    each start/end then pulled onto where her voice is actually sounding. WHY not the service's times alone:
    round 12 measured them padded by up to 0.7 s on this voice."""
    sw = _json.load(open(SERVICE_WORDS))
    aw = _json.load(open(ASR_WORDS))
    a, b = [_norm(w["w"]) for w in sw], [_norm(w["w"]) for w in aw]
    m = _difflib.SequenceMatcher(None, a, b, autojunk=False)
    times = [None] * len(sw)
    for i, j, n in m.get_matching_blocks():
        for k in range(n):
            times[i + k] = (aw[j + k]["start"], aw[j + k]["end"])
    # unmatched (e.g. "ever-scarce" heard as "ever -scarce"): the service's time, shifted by the local offset
    for i, tt in enumerate(times):
        if tt is None:
            near = [k for k in range(len(sw)) if times[k] is not None and not isinstance(times[k], list)]
            k = min(near, key=lambda q: abs(q - i))
            off = times[k][0] - sw[k]["start"]
            times[i] = [sw[i]["start"] + off, sw[i]["end"] + off]
    x, sr = _load()
    t, on = heard(x, sr)
    out = []
    for w, (s, e) in zip(sw, times):
        s, e = float(s), float(e)
        i, j = int(round(s * 100)), int(round(e * 100))
        # WHY past a silence inside the word's span (measured: the recogniser gives "What" 71.20-72.28 s,
        # but she is silent 71.40-72.14 and says it at the end): a start is moved past the last silent run
        # of 0.2 s or more inside the span
        run = 0
        for q in range(i, min(j, len(on))):
            run = run + 1 if not on[q] else 0
            if run >= 20 and q + 1 < j:
                i = q + 1
        while i < len(on) - 1 and not on[i] and i < j:
            i += 1
        # WHY back to the sound's onset after a pause (measured: the recogniser put "Blinded" at 38.00 s and
        # "shareholder" 0.6 s late, while her voice is already at -9 dB from 37.75 s): when the word follows a
        # pause of 0.15 s or more, its start moves back to where the sounding run it sits in began
        prev_end = out[-1]["end"] if out else 0.0
        if s - prev_end >= 0.15:
            floor = int(round((prev_end + 0.02) * 100))
            i0 = i
            while i - 1 > floor and on[i - 1]:
                i -= 1
            # only when a real silence separates the two words: "However, recently" runs on unbroken in the
            # audio, and walking back to the previous word's (recognised) end there would invent a start
            if i - 1 <= floor:
                i = i0
        while j > i and j < len(on) and not on[j]:
            j -= 1
        out.append(dict(w=w["w"], start=round(i / 100, 3), end=round(max(i / 100 + 0.05, min(e, j / 100 + 0.01)), 3)))
    return out


def check_words(ws):
    """Her read says the committed script's words, in order, and never 'general' (by the recogniser)."""
    have = [_norm(w["w"]) for w in ws]
    want = [_norm(w) for w in script_words()]
    if have != want:
        d = [x for x in _difflib.ndiff(want, have) if x[0] in "+-"]
        raise SystemExit(f"r13-screens: her word list is not the committed script: {d[:12]}")
    heard_txt = " ".join(_norm(w["w"]) for w in _json.load(open(ASR_WORDS)))
    if "general" in heard_txt:
        raise SystemExit("r13-screens: the recogniser heard 'general' in her read")
    r = _difflib.SequenceMatcher(None, want, [_norm(w["w"]) for w in _json.load(open(ASR_WORDS))], autojunk=False).ratio()
    return round(r, 4)


def chunks(ws, x, sr):
    """Her read cut at the BOUNDS words: [(src start, src end, end word index)], from the audio's own
    silences (the pause after each bound word is where the level falls 32 dB under her loud speech)."""
    t, on = heard(x, sr)
    sp = _np.where(on)[0]
    first, last = t[sp[0]], t[sp[-1]]
    ends, k = [], 0
    for i, w in enumerate(ws):
        if k < len(BOUNDS) and w["w"] == BOUNDS[k]:
            ends.append(i)
            k += 1
    if k != len(BOUNDS):
        raise SystemExit(f"r13-screens: bound word {BOUNDS[k]!r} not found in order")
    out, a = [], first
    for i in ends:
        # the pause: the longest silent run between this word's middle and the next word's start
        lo, hi = (ws[i]["start"] + ws[i]["end"]) / 2, ws[i + 1]["start"] + 0.15
        sel = _np.where((t >= lo) & (t <= hi))[0]
        best, run, bs = (0, 0, 0), 0, 0
        for q in sel:
            if not on[q]:
                run, bs = (run + 1, bs) if run else (1, q)
                if run > best[0]:
                    best = (run, bs, q)
            else:
                run = 0
        if best[0] < 25:
            raise SystemExit(f"r13-screens: no pause of 0.25 s after {ws[i]['w']!r} ({lo:.2f}-{hi:.2f} s)")
        out.append((round(float(a), 3), round(float(t[best[1]]), 3), i))
        a = t[best[2]] + 0.01
    out.append((round(float(a), 3), round(float(last), 3), len(ws) - 1))
    return out


# ------------------------------------------------------------------ her read placed on the music's grid

def layout(ch):
    """Where each chunk starts on the film clock. Chunk 0 starts in bar 2 (bar 1 is the music alone); every
    later chunk's pause is the length (inside PAUSE_*) nearest her own that puts her end END_TARGET s before
    a grid line (a bar line preferred, a half-bar allowed). The last ends before a bar line."""
    half = BAR / 2

    def options(k, prev_end, need_bar):
        a, z, _ = ch[k]
        dur = z - a
        if k == 0:
            cands = [(INTRO_BARS * BAR + lead, None) for lead in _np.arange(0.10, 1.20, 0.01)]
        else:
            nat = a - ch[k - 1][1]
            lo, hi = PAUSE_COLON if ch[k - 1][2] in _COLON_IDX else PAUSE_SENT
            cands = [(prev_end + p, nat) for p in _np.arange(lo, hi + 1e-9, 0.01)]
        res = []
        for s, nat in cands:
            e = s + dur
            g = _np.ceil((e + END_EARLY[0]) / half) * half
            early = g - e
            if early > END_EARLY[1]:
                continue
            on_bar = abs(g / BAR - round(g / BAR)) < 1e-6
            if need_bar and not on_bar:
                continue
            # WHY lengthening costs more than shortening (1.5x): her untightened read is already 89.7 s, so the
            # film runs about 20 s longer than the Lily cut; the fit should not add more time than it must.
            # A half-bar costs a little (a bar line is the base's place for a change), less than a long pause
            if nat:
                d = (s - prev_end) - nat
                move = d * 1.5 if d > 0 else -d
            else:
                move = (s - INTRO_BARS * BAR - 0.12) * 0.8        # chunk 0: her first word soon after bar 2's downbeat
            cost = abs(early - END_TARGET) * 0.5 + (0.0 if on_bar else 0.15) + move
            res.append((float(cost), round(float(s), 3), round(float(e), 3), round(float(g), 4), bool(on_bar)))
        return res

    out = []
    n = len(ch)
    for k in range(n - 1):
        prev_end = out[-1][1] if out else 0.0
        opts = options(k, prev_end, False)
        if k == n - 2:
            # WHY a joint choice for the last two: the last chunk must end before a BAR line (the short
            # ending's two beats then land the name), and a pause range narrower than a bar may not reach one
            # from every end of the chunk before it
            pairs = []
            for o in opts:
                lst = options(n - 1, o[2], True)
                if lst:
                    b = min(lst)
                    pairs.append((o[0] + b[0], o, b))
            if not pairs:
                raise SystemExit("r13-screens: the last two chunks cannot reach a bar line")
            _, o, b = min(pairs)
            out += [o[1:], b[1:]]
            break
        if not opts:
            raise SystemExit(f"r13-screens: chunk {k} cannot end before a grid line")
        out.append(min(opts)[1:])
    return out


_COLON_IDX = set()


def plan():
    """Everything about her read on the film clock (cached in WORK/plan.json)."""
    global _COLON_IDX
    x, sr = _load()
    ws = words_on_source()
    ratio = check_words(ws)
    _COLON_IDX = {i for i, w in enumerate(ws) if w["w"] in COLONS}
    ch = chunks(ws, x, sr)
    lay = layout(ch)
    offs = [s - a for (a, _, _), (s, _, _, _) in zip(ch, lay)]
    # every word moves with its chunk
    film_words, k = [], 0
    for i, w in enumerate(ws):
        while i > ch[k][2]:
            k += 1
        film_words.append(dict(w=w["w"], start=round(w["start"] + offs[k], 3), end=round(w["end"] + offs[k], 3)))
    body_end = lay[-1][2]
    n_body = int(round(body_end / BAR))
    land = R.land_after(n_body, BPM, "short")
    t, on = heard(x, sr)
    # her sounding spans on the film clock (merged across gaps under 0.25 s), for "struck only in her
    # pauses": each chunk's spans, shifted by that chunk's offset
    spans = []
    for (a, z, _), off in zip(ch, offs):
        sel = _np.where((t >= a - 0.02) & (t <= z + 0.02))[0]
        cur = None
        for q in sel:
            if on[q]:
                if cur is not None and t[q] - cur[1] <= 0.25:
                    cur[1] = t[q]
                else:
                    if cur is not None:
                        spans.append((round(cur[0] + off, 3), round(cur[1] + 0.01 + off, 3)))
                    cur = [t[q], t[q]]
        if cur is not None:
            spans.append((round(cur[0] + off, 3), round(cur[1] + 0.01 + off, 3)))
    return dict(ratio=ratio, chunks=ch, layout=lay, offsets=[round(o, 4) for o in offs], words=film_words,
                spans=spans, n_body=n_body, land=land, end_card=round(land - CARD_BEFORE_LAND, 3),
                # WHY a whole number of frames that is also a whole millisecond (frames a multiple of 3): the
                # length check compares the file's length as reported to 3 decimals against the asked length
                # with a 1.5-sample tolerance, so 2894 frames (96.46667 s, exact in the file) read 96.467 and
                # failed; 2895 frames is 96.5 s on both clocks
                length=int(_np.ceil((land + TAIL_AFTER_LAND) * FPS / 3.0)) * 3 / FPS)


def _cached_plan():
    path = _os.path.join(WORK, "plan.json")
    if _os.path.exists(path):
        return _json.load(open(path))
    p = plan()
    _os.makedirs(WORK, exist_ok=True)
    with open(path, "w") as f:
        _json.dump(p, f, indent=0)
    return p


PLAN = _cached_plan()


# ------------------------------------------------------------------ the music

def bar_chords():
    """One chord per body bar (two where a chunk ends before a half-bar), from CHUNK_CHORDS."""
    n = PLAN["n_body"]
    halves = [None] * (2 * n)
    halves[0] = INTRO_CHORD
    # chunk 0's chord from her first word's bar (bar 2); each later chunk's from the grid line before it
    halves[2 * INTRO_BARS] = CHUNK_CHORDS[0]
    for k, (_, _, g, _) in enumerate(PLAN["layout"][:-1]):
        h = int(round(g / (BAR / 2)))
        if h < 2 * n:
            halves[h] = CHUNK_CHORDS[k + 1]
    cur = halves[0]
    for i in range(2 * n):
        cur = halves[i] or cur
        halves[i] = cur
    return [[halves[2 * k]] if halves[2 * k] == halves[2 * k + 1] else [halves[2 * k], halves[2 * k + 1]]
            for k in range(n)]


def figures():
    """Per body bar, 8 eighths: the base's rocking pattern where she is silent (a note keeps its place when
    it falls AFTER_FILL s after her last sound and BEFORE s before her next), and under her the thread: the
    chord's low root on beat 1, held, nothing else struck."""
    st = BAR / 8
    out = []
    spans = PLAN["spans"]
    for k in range(PLAN["n_body"]):
        toks = []
        for i, tok in enumerate(ROCK.split()):
            t = k * BAR + i * st
            wait = AFTER if i == 0 else AFTER_FILL
            busy = any(a - BEFORE < t < b + wait for a, b in spans)
            if busy:
                # WHY the thread (round 13): "over a whole film the music must not feel like it stops and
                # starts". The root sits under her lowest pitch (C3, 131 Hz: the roots here are B-flat 1 to
                # A-flat 2, 58-104 Hz), struck once a bar (0.43 a second) and held: the good base's own bass
                toks.append("b" if i in THREAD_BEATS else "r")
            else:
                toks.append(tok)
        out.append(" ".join(toks))
    return out


def _piece():
    pl = PLAN
    words = _os.path.join(WORK, "words.json")
    txt = _json.dumps(pl["words"], indent=0)
    if not _os.path.exists(words) or open(words).read() != txt:
        with open(words, "w") as f:
            f.write(txt)
    speech = speech_from_words(words, 0.0, start_at=0.0)
    land = pl["land"]
    length = pl["length"]
    q = {w["w"].lower().strip(".,:"): w["start"] for w in pl["words"]}
    picture = [(0.0, "the wall, opening"), (q["however"], "the hush"), (q["wonderful"], "something wonderful"),
               (pl["end_card"], "the end card"), (land, "the name")]
    brief = R.Brief("narrated", length, ("storybook", "warm", "hopeful"), "subtle",
                    moments=[(q["wonderful"], "wonderful")], picture=picture, logo_at=land)
    chords = bar_chords()
    p = R.narrated(
        "r13-screens", length, land=land, speech=speech, bpm=BPM, chords=[chords[0][0]], brief=brief,
        subtle=True, ending="short", changes=[], seed=13,
        # WHY no tune before the logo: the narrated rule (the tune only after her last word), and she speaks
        # until 1.15 s before the name; the logo is the tune (the you-co-ded cell) and lands on the name
        tune=[],
        owner_over=dict(pulse="chord", swing="straight", sustain="pad"), touch=G.FIG_TOUCH,
        tune_fit="allow",
        # WHY logo="piano" (fresh review, round 13): the recipe's default "quiet" logo adds a held-string swell
        # (viola/violin on E-flat 3 to E-flat 5) and a sine sub under the name. Standing rule: no strings; the
        # approved own15 final and the storybook film both end on the piano-only logo for this reason
        logo="piano",
        notes="round 13 screens: the whole fairytale, composed around the storyteller's second read "
              f"({BPM:g} bpm, C minor, she rests on C)",
        voice_mux=dict(path=_os.path.join(WORK, "voice.wav"), t_from=0.0, start_at=0.0, gap_lu=GAP))
    body = [s for s in p.sections if not getattr(s, "ending", False)]
    figs = figures()
    k = 0
    for s in body:
        s.chords = [list(c) for c in chords[k:k + s.bars]]
        s.figure = figs[k:k + s.bars]
        s.fig_floor = G.REGISTER["base"]
        s.step = 0.5
        if s.label.startswith("under her"):
            # WHY softer (as round 12): the pattern in her pauses follows her soft sentence ends
            s.fig_touch = G.FIG_TOUCH - 0.08
        else:
            s.level_db = -2.0       # the intro bar: as round 12, the music alone a little forward
        k += s.bars
    if k != pl["n_body"]:
        raise SystemExit(f"r13-screens: the recipe made {k} body bars, the plan needs {pl['n_body']}")
    import tune as T
    from dsp import note
    # WHY: the point of the key. The chord sounding at each of her chunk ends holds C (her resting note)
    for (_, e, _, _), ch in zip(pl["layout"], CHUNK_CHORDS):
        if note("C3") % 12 not in T.CHORD_TONES[ch]:
            raise SystemExit(f"r13-screens: she rests on C over {ch} at {e:.2f} s")
    p.bed = dict(p.bed or {}, **dict(G.PAD, pad_range=("F4", "Eb5"), pad_voices=3, pad_want=["C"]))
    p.loudness = -18.5
    return p


PIECE = _piece()
FILMS = [Film("r13-screens", PIECE, picture=PIECE.brief.picture, copy_to=None)]
FILM = FILMS[0]


# ------------------------------------------------------------------ her track, the picture's files, delivery

def _ride(v, sr, spans, floor_below=4.0):
    """Round 12's fader ride (film_r12_voice._ride), unchanged: her words that fall more than `floor_below` dB
    under her median speaking level are lifted, up to RIDE_DB, inside her spans only, smoothly."""
    hop = int(0.01 * sr)
    w = int(0.12 * sr)
    pw = _np.convolve(v * v, _np.ones(w) / w, mode="same")[::hop]
    lv = 10 * _np.log10(pw + 1e-12)
    t = _np.arange(len(lv)) * hop / sr
    inside = _np.zeros(len(lv), bool)
    for a, b_ in spans:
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
    """Her read on the film clock. Each chunk keeps its own audio from the middle of the pause before it to
    the middle of the pause after it; a pause is lengthened by silence put in at its quietest point, or
    shortened by taking audio out there (10 ms crossfades). Her words and breaths are untouched."""
    import soundfile as sf
    from scipy.signal import lfilter
    from film_r10_book import _biquad
    x, sr = _load()
    (f1, d1), (f2, d2) = EQ
    for kind, f0, db, q in (("peak", f1, d1, 1.0), ("shelf", f2, d2, 0.7)):
        b, a = _biquad(kind, f0, db, q, sr)
        x = lfilter(b, a, x)
    t, db = _frames(x, sr)
    ch, lay = PLAN["chunks"], PLAN["layout"]
    L = int(round((PIECE.length + 1.0) * sr))
    out = _np.zeros(L)
    # cut points in each pause: its quietest 10 ms frame (source clock), the same for both chunks around it
    cuts = []
    for k in range(len(ch) - 1):
        a, b = ch[k][1] + 0.08, ch[k + 1][0] - 0.08
        sel = _np.where((t >= a) & (t <= b))[0]
        cuts.append(float(t[sel[_np.argmin(db[sel])]]) if len(sel) else (ch[k][1] + ch[k + 1][0]) / 2)
    fade = int(0.01 * sr)
    for k, ((a, z, _), (s, _, _, _)) in enumerate(zip(ch, lay)):
        off = s - a
        lo = cuts[k - 1] if k else max(0.0, a - 0.12)
        hi = cuts[k] if k < len(cuts) else min(len(x) / sr, z + 0.3)
        # where the pause's two halves would overlap (a shortened pause), each side gives up half
        if k:
            prev_hi = cuts[k - 1] + PLAN["offsets"][k - 1]
            lo_out = lo + off
            if lo_out < prev_hi:
                lo += (prev_hi - lo_out) / 2 + 0.005
        if k < len(cuts):
            nxt_lo = cuts[k] + PLAN["offsets"][k + 1]
            if hi + off > nxt_lo:
                hi -= (hi + off - nxt_lo) / 2 + 0.005
        seg = x[int(round(lo * sr)):int(round(hi * sr))].copy()
        seg[:fade] *= _np.linspace(0, 1, fade)
        seg[-fade:] *= _np.linspace(1, 0, fade)
        i0 = int(round((lo + off) * sr))
        out[i0:i0 + len(seg)] += seg[:max(0, L - i0)]
    if RIDE_DB:
        out = _ride(out, sr, PLAN["spans"])
    _os.makedirs(WORK, exist_ok=True)
    path = _os.path.join(WORK, "voice.wav")
    sf.write(path, out, sr, subtype="PCM_24")
    return path


def film_files():
    """The picture's two inputs (committed source): her word times on the film clock (the cues re-time every
    moment of take1b from them) and the timing file (where the end card comes, how long the film runs)."""
    with open(FILM_WORDS, "w") as f:
        _json.dump(PLAN["words"], f, indent=0)
    with open(FILM_TIMING, "w") as f:
        _json.dump(dict(endCard=PLAN["end_card"], seconds=PLAN["length"], frames=int(round(PLAN["length"] * FPS)),
                        land=PLAN["land"], bpm=BPM,
                        note="written by scripts/campaign/sound/songbook/src/film_r13_screens.py film_files(); "
                             "the music's name lands at `land`"), f, indent=1)
    return FILM_WORDS, FILM_TIMING


def deliver(picture=None):
    """The film: the score rendered whole, her treated voice and the music at the gap (the smallest from GAP_LU
    up that keeps her worst 1.67 s window 3.5 dB over the music: "no louder than needed to be understood"),
    a plain gain to TARGET_LUFS or the -1 dBTP ceiling, whichever is lower, over the picture."""
    import pyloudnorm as pyln
    import soundfile as sf
    from scipy.signal import resample_poly
    import build
    import voicemix
    p = PIECE
    wav = _os.path.join(WORK, "music.wav")
    _, st = build.one(p, path=wav)
    y, sr = sf.read(wav, dtype="float64", always_2d=True)
    gap = None
    for g_try in _np.arange(GAP_LU, 20.01, 0.5):
        p.voice_mux = dict(p.voice_mux, gap_lu=float(g_try))
        mg = voicemix.margin(p, y, sr)
        if mg and mg[1] >= 3.5:
            gap = float(g_try)
            break
    if gap is None:
        raise SystemExit("r13-screens: no gap up to 20 LU keeps her 3.5 dB over the music")
    v, gm = voicemix.mux(p, y, sr)
    n = int(round(p.length * sr))
    mix = (y * gm + v[:len(y)])[:n]
    meter = pyln.Meter(sr)
    lu = meter.integrated_loudness(mix)
    tp0 = 20 * _np.log10(_np.abs(resample_poly(mix, 4, 1, axis=0)).max())
    gain = min(TARGET_LUFS - lu, -1.0 - tp0)
    mix = mix * 10 ** (gain / 20)
    f = int(0.02 * sr)
    mix[:f] *= _np.linspace(0, 1, f)[:, None]
    # WHY a 1.2 s fade at the very end: the film stops inside the logo chord's ring (3 s after the name)
    e = int(1.2 * sr)
    mix[-e:] *= _np.linspace(1, 0, e)[:, None] ** 2
    out = _os.path.join(WORK, "mix.wav")
    sf.write(out, mix, sr, subtype="PCM_24")
    music_only = _os.path.join(WORK, "music-at-gap.wav")
    sf.write(music_only, (y * gm)[:n] * 10 ** (gain / 20), sr, subtype="PCM_24")
    rep = dict(gap_lu=gap, lufs=round(float(meter.integrated_loudness(mix)), 2), true_peak=round(float(tp0 + gain), 2),
               gain_db=round(float(gain), 2), margin=voicemix.margin(p, y, sr), levels=voicemix.levels(p, y, sr),
               hard=[(h["id"], bool(h["ok"] if h["id"] != "narrator-masked" else mg[1] >= 3.0)) for h in st["hard"]],
               # WHY the reasons too: a failed check must say why in the delivered facts, not only pass/fail
               hard_why={h["id"]: h.get("why") for h in st["hard"] if not h["ok"]})
    if picture:
        _os.makedirs(OUT_DIR, exist_ok=True)
        mp4 = _os.path.join(OUT_DIR, "fairytale-screens.mp4")
        _sp.run(["ffmpeg", "-v", "error", "-y", "-i", picture, "-i", out, "-map", "0:v", "-map", "1:a", "-c:v", "copy",
                 "-c:a", "aac", "-b:a", "256k", "-t", f"{p.length:g}", mp4], check=True)
        rep["mp4"] = mp4
    with open(_os.path.join(WORK, "deliver.json"), "w") as fh:
        _json.dump(rep, fh, indent=1, default=float)
    print(rep)
    return rep


if __name__ == "__main__":
    import sys
    if "prep" in sys.argv:
        print(make_voice(), film_files())
    if "deliver" in sys.argv:
        pic = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("picture=")), None)
        deliver(pic)
