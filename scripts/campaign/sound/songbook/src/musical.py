"""IS IT MUSIC? readings (2026-11-28, the round-11 post-mortem).

WHY this file: round 11's "Make it mine" B and C passed every unity and clear-parts reading and
were judged "genuinely the worst things you've produced yet ... truly terrible and discordant,
barely qualifies as music. no melody or consistency throughout any of it". The old readings asked
"do the layers rub?" and "are the layers one piece?"; none asked the questions a listener answers
first: is there a tune that comes back, can I follow the chords, can I find the beat, does a
pattern last long enough to become familiar. The post-mortem (reference/README.md, "Round 11
post-mortem") found B and C failed exactly those, and the clips he liked pass them. These are
those questions as readings, from the notes:

    readings(band, plans, piece, t0=None, t1=None)  -> {id: (value text, near)}  (never a failure)
    faults(band, plans, piece)                      -> hard-check rows (only the two real faults)
    MEANING                                         -> one line per reading for the report

"Heard" leaves out the parts a listener mostly cannot place as a pitch: the sine sub and the
"thump" (a low sine), and any plain sine below C3 (on a phone or laptop speaker a 50-130 Hz sine
is felt, not heard as a note; round 11 B carried every chord root on one, so the chords vanished).
Nothing musical is ever added or bent to move one of these; they say where to look.
"""
import numpy as np

import tune as T

KEY = {0, 2, 3, 5, 7, 8, 10}                 # E-flat major / C minor
CELL = (10, 7, 5)                            # you-co-ded: B-flat, G, F (pitch classes)
FELT_NOT_HEARD = ("sub", "thump")            # parts that are a low sine (score.py _log part names)
SINE_PARTS = ("sine", "synth")


def heard(e):
    """WHY: a plain sine under C3 gives no pitch on small speakers (see the module note)."""
    if e.get("part") in FELT_NOT_HEARD or e.get("bus") == "sub":
        return False
    if e.get("part") in SINE_PARTS and e["m"] < 48:
        return False
    return True


def _bars(plans):
    """Body bars (the ending plan excluded): (beat0, beats, [chords])."""
    out = []
    for p in plans[:-1]:
        for b in p.bars:
            out.append((float(b.beat), float(p.blen), list(b.chords)))
    return out


def _chord_at(bar, beat):
    b0, n, ch = bar
    return ch[0] if (len(ch) == 1 or beat - b0 < n / 2) else ch[1]


def _bass_pc(chord):
    return T.root_of(chord.split("/")[1]) if "/" in chord else T.root_of(chord)


def _third_pcs(chord):
    """The note(s) that say major, minor or sus: the third, else (sus) the 4th or 2nd."""
    r = T.root_of(chord)
    tones = T.CHORD_TONES.get(chord, set())
    th = {(r + 3) % 12, (r + 4) % 12} & tones
    return th or ({(r + 5) % 12, (r + 2) % 12} & tones)


def _body(band, plans):
    end = plans[-1].beat0
    return [e for e in band.log if e["beat"] < end - 1e-6 and (e.get("canon") or ("",))[0] not in ("logo", "ending")]


def _in(bar, e):
    b0, n, _ = bar
    return e["beat"] < b0 + n - 1e-6 and e["beat"] + e["dur"] > b0 + 1e-6


def _phrases(tune, gap=1.0):
    out, cur = [], []
    for e in sorted(tune, key=lambda e: e["beat"]):
        if cur and e["beat"] - (cur[-1]["beat"] + cur[-1]["dur"]) > gap + 1e-6:
            out.append(cur)
            cur = []
        cur.append(e)
    if cur:
        out.append(cur)
    return out


def _has_cell(ph):
    """The cell as the ear knows it: B-flat UP to G, then down a step to F. WHY the direction:
    round 11 B played B-flat 5 DOWN to G5, the same letters but another tune to a listener."""
    for a, b, c in zip(ph, ph[1:], ph[2:]):
        if (a["m"] % 12, b["m"] % 12, c["m"] % 12) == CELL and b["m"] > a["m"] and c["m"] < b["m"]:
            return True
    return False


def _shape(ph):
    """A phrase's opening as a listener remembers it: the first three lengths and which way it moves."""
    d = tuple(round(e["dur"] * 2) / 2 for e in ph[:3])
    s = tuple(int(np.sign(b["m"] - a["m"])) for a, b in zip(ph[:3], ph[1:3]))
    return d, s


def _worst(num, den, k=4):
    """(worst share over any k bars in a row, share over all bars). WHY the worst stretch: round 11
    B's faults lived in its last 8 bars; over the whole film (21 bars of round 10 before them) every
    share looked fine."""
    num, den = np.asarray(num, float), np.asarray(den, float)
    whole = num.sum() / max(1.0, den.sum())
    if len(num) <= k:
        return whole, whole
    ws = [num[i:i + k].sum() / max(1.0, den[i:i + k].sum()) for i in range(len(num) - k + 1)]
    return min(ws), whole


def readings(band, plans, piece, t0=None, t1=None):
    """The readings over the body, or over the bars that start in [t0, t1) seconds."""
    bars = _bars(plans)
    if t0 is not None:
        tm = band.tm
        bars = [b for b in bars if t0 - 1e-3 <= tm.seconds(b[0]) < (t1 if t1 is not None else 1e9) - 1e-3]
    if not bars:
        return {}
    lo, hi = bars[0][0], bars[-1][0] + bars[-1][1]
    body = [e for e in _body(band, plans) if e["beat"] < hi - 1e-6 and e["beat"] + e["dur"] > lo + 1e-6]
    hrd = [e for e in body if heard(e)]
    struck = [e for e in hrd if lo - 1e-6 <= e["beat"] < hi - 1e-6]
    tune = [e for e in struck if e["role"] == "lead"]
    R = {}

    # 1. A TUNE THAT COMES BACK: phrases that are the cell, or open like an earlier phrase
    phs = [p for p in _phrases(tune) if len(p) >= 3]
    seen, echo, cells = [], 0, 0
    for p in phs:
        c = _has_cell(p)
        cells += int(c)
        echo += int(c or _shape(p) in seen)
        seen.append(_shape(p))
    if phs:
        R["tune-returns"] = (f"{echo}/{len(phs)} phrases are the cell or open like an earlier one (the cell {cells}x)",
                             echo / len(phs) >= 0.5)
    else:
        R["tune-returns"] = ("no tune phrase", False)
    # the longest stretch with no tune note sounding, in bars
    cov = np.zeros(int((hi - lo) * 4) + 1)
    for e in tune:
        cov[int((e["beat"] - lo) * 4):int((e["beat"] + max(e["dur"], 0.5) - lo) * 4)] = 1
    run = best = 0
    for v in cov:
        run = 0 if v else run + 1
        best = max(best, run)
    R["tune-gap"] = (f"{best / 16:.1f} bars at most without the tune", best / 16 <= 4.0)
    if getattr(piece, "speech", None):
        # WHY: under a narrator the tune waits for her last word (SONGBOOK, Under a narrator), so a
        # long gap and few phrases are the rule there, not a sign of a missing tune
        for k in ("tune-returns", "tune-gap"):
            R[k] = (R[k][0] + " (narrated: the tune waits for her)", True)

    # 2. THE CHORDS A LISTENER CAN FOLLOW
    nchords = [len(set(b[2])) for b in bars]
    R["chords-per-bar"] = (f"mean {np.mean(nchords):.2f}, max {max(nchords)}", max(nchords) <= 2)
    root_b, chord_b = [], []
    for bar in bars:
        b0, n, _ = bar
        c = _chord_at(bar, b0)
        live = [e for e in hrd if _in(bar, e)]
        # the lowest heard note sounding on the bar's first beat
        first = [e for e in live if e["beat"] <= b0 + 1.0 + 1e-6]
        root_b.append(int(bool(first) and min(first, key=lambda e: e["m"])["m"] % 12 == _bass_pc(c)))
        pcs = {e["m"] % 12 for e in live if e["beat"] < b0 + n / 2 and e["beat"] + e["dur"] > b0}
        chord_b.append(int(T.root_of(c) in pcs | {_bass_pc(c)} and bool(_third_pcs(c) & pcs)))
    w, rw = _worst(root_b, [1] * len(bars))
    R["root-heard"] = (f"{100 * sum(root_b) / len(bars):.0f} % of bars; worst 4 bars {100 * w:.0f} %", rw >= 0.5 and w >= 0.5)
    w, cw = _worst(chord_b, [1] * len(bars))
    R["chord-heard"] = (f"{100 * sum(chord_b) / len(bars):.0f} % of bars; worst 4 bars {100 * w:.0f} %", cw >= 0.75)
    bed = [e for e in struck if e["role"] != "lead"]
    bad = 0
    for e in bed:
        bar = next((b for b in bars if b[0] - 1e-6 <= e["beat"] < b[0] + b[1] - 1e-6), None)
        c = _chord_at(bar, e["beat"]) if bar else None
        if c in T.CHORD_TONES and e["m"] % 12 not in T.colour_tones(c):
            bad += 1
    outk = sum(1 for e in struck if e["m"] % 12 not in KEY)
    R["notes-in-key"] = (f"{100 * (1 - outk / max(1, len(struck))):.0f} % in key; "
                         f"{100 * bad / max(1, len(bed)):.0f} % of bed notes off their chord",
                         outk / max(1, len(struck)) <= 0.02 and bad / max(1, len(bed)) <= 0.10)
    # how many different pitch classes the bed (not the tune) gives each bar: 2 is a ticking interval
    pcb = [len({e["m"] % 12 for e in hrd if e["role"] != "lead" and _in(b, e)}) for b in bars]
    R["bed-notes-per-bar"] = (f"median {np.median(pcb):.0f} different notes, fewest {min(pcb)}", min(pcb) >= 3)

    # 3. A BEAT A LISTENER CAN FIND
    hit_b, beats_b, grid_b, n_b = [], [], [], []
    for b0, n, _ in bars:
        st = [e for e in struck if b0 - 1e-6 <= e["beat"] < b0 + n - 1e-6]
        hit_b.append(len({int(round(e["beat"])) for e in st if abs(e["beat"] - round(e["beat"])) < 0.06}))
        beats_b.append(int(round(n)))
        grid_b.append(sum(1 for e in st if abs(e["beat"] * 2 - round(e["beat"] * 2)) < 0.12))
        n_b.append(len(st))
    w, a = _worst(hit_b, beats_b)
    R["beats-struck"] = (f"{100 * a:.0f} % of beats have a heard note on them; worst 4 bars {100 * w:.0f} %", w >= 0.6)
    w, a = _worst(grid_b, n_b)
    R["on-the-grid"] = (f"{100 * a:.0f} % of heard notes on the eighth-note grid; worst 4 bars {100 * w:.0f} %", w >= 0.85)
    # the heard rhythm per bar (every heard part together): how long one rhythm lasts
    rh = [tuple(sorted({round((e["beat"] - b[0]) * 4) / 4 for e in struck if b[0] - 1e-6 <= e["beat"] < b[0] + b[1] - 1e-6}))
          for b in bars]
    same = sum(1 for a, b in zip(rh, rh[1:]) if a == b)
    R["rhythm-holds"] = (f"{100 * same / max(1, len(rh) - 1):.0f} % of bars keep the last bar's rhythm, "
                         f"{len(set(rh))} different rhythms in {len(rh)} bars", len(set(rh)) <= max(2, len(rh) // 2))

    # 4. PARTS THAT LAST: entries and exits, bar to bar
    def layer(e):
        return "tune" if e["role"] == "lead" else e.get("part") or e["bus"]
    per = [{layer(e) for e in body if _in(b, e) and layer(e) != "tune"} for b in bars]
    moves = sum(len(a ^ b) for a, b in zip(per, per[1:]))
    R["parts-come-and-go"] = (f"{moves} entries or exits of a bed part in {len(bars)} bars", moves <= len(bars) / 4)
    elec = [e for e in body if e.get("part") in FELT_NOT_HEARD + SINE_PARTS]
    R["electronic-notes"] = (f"{100 * len(elec) / max(1, len(body)):.0f} % of notes are sine/sub/thump", len(elec) <= 0.1 * len(body))
    return R


def faults(band, plans, piece):
    """THE TWO REAL FAULTS (hard checks, v4 pieces): each is a thing no accepted clip does and the
    rejected ones did for whole bars at a time (reference/README.md, round 11 post-mortem).
    1. beat-lost: two bars in a row where notes are struck (3 or more a bar) but none on a beat
       (round 11 C: the chop on the off-beats only, the beat carried by a low thump).
    2. chord-lost: two bars in a row where what is heard gives fewer than three different notes,
       or not the chord's root (or bass) at all (round 11 C: B-flat and G alone over C minor, G
       and F alone over F minor). WHY not "root and third": an open fifth (E-flat, B-flat, F) is a
       real, pleasant sound; two notes ticking is not a chord.
    A held chord with no new notes (under a narrator) is neither."""
    bars = _bars(plans)
    body = [e for e in _body(band, plans) if heard(e)]
    lost_b, lost_c, rb, rc = [], [], 0, 0
    for i, bar in enumerate(bars):
        b0, n, _ = bar
        st = [e for e in body if b0 - 1e-6 <= e["beat"] < b0 + n - 1e-6]
        offbeat_only = len(st) >= 3 and not any(abs(e["beat"] - round(e["beat"])) < 0.06 for e in st)
        rb = rb + 1 if offbeat_only else 0
        if rb == 2:
            lost_b.append(i)
        c = _chord_at(bar, b0)
        live = [e for e in body if _in(bar, e)]
        pcs = {e["m"] % 12 for e in live}
        has = len(pcs) >= 3 and (T.root_of(c) in pcs or _bass_pc(c) in pcs)
        rc = rc + 1 if (live and not has) else 0
        if rc == 2:
            lost_c.append(i)
    out = [dict(id="beat-lost", ok=not lost_b, value=len(lost_b), limit="0",
                why="every stretch of struck notes puts some on the beat" if not lost_b else
                f"bars {', '.join(str(i) + '-' + str(i + 1) for i in lost_b)}: notes struck only between the beats "
                "for two bars (the listener loses the beat): put the pattern's first note on beat 1"),
           dict(id="chord-lost", ok=not lost_c, value=len(lost_c), limit="0",
                why="every bar gives at least three heard notes including its root" if not lost_c else
                f"bars {', '.join(str(i) + '-' + str(i + 1) for i in lost_c)}: fewer than three different heard "
                "notes, or no root, for two bars (a sine sub does not count): give the piano the root, third and fifth")]
    return out


MEANING = {
    "tune-returns": "tune phrases that are the you-co-ded cell or open (rhythm and direction) like an earlier one; "
                    "liked pieces: at least half. A tune is a line that comes back, not a string of new shapes",
    "tune-gap": "the longest stretch with no tune note; liked pieces at most 4 bars (the logo is not counted)",
    "chords-per-bar": "distinct chords per bar (liked: 1, two only at a cadence or where the picture doubles its pace)",
    "root-heard": "bars whose lowest HEARD note on beat 1 is the chord's root (a sine sub is not heard); liked 100 %, "
                  "worst 4 bars 100 %; r11 B worst 25 %, C 0 %",
    "chord-heard": "bars whose heard notes in the first half hold the root and the third (or sus note); liked 85-100 % "
                   "(worst 4 bars >= 75 %); r11 C worst 0 %",
    "notes-in-key": "struck notes in E-flat major / C minor, and bed notes outside their chord's colours",
    "bed-notes-per-bar": "different notes the bed gives each bar; 2 is an interval ticking, not a chord (liked >= 3)",
    "beats-struck": "beats with a heard note on them; liked 96-100 % (worst 4 bars >= 88 %); r11 B worst 36 %, C 19 %",
    "on-the-grid": "heard notes on the eighth-note grid; liked 100 %; r10 mim ('too chaotic') worst 83 %, r11 B worst 70 %",
    "rhythm-holds": "how often a bar keeps the last bar's heard rhythm (all parts together); a pattern that "
                    "lasts becomes familiar",
    "parts-come-and-go": "bed parts entering or leaving, bar to bar (liked: one every 4 bars or fewer)",
    "electronic-notes": "notes on the sine, sub and thump voices (liked pieces: 0 %)",
}
