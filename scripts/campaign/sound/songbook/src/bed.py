"""THE BED (the rebuild, 2026-11-24; toolkit-plan a3, c1-c4): the quiet, steady background that
sounds under everything, and the CHANGE PLAN that evolves it slowly.

The stack, in order of importance:
  1. SUSTAIN  something held under everything, >= 95 % of the time: a soft pad (default), held
              strings or a pedalled piano ring ([OWNER] recipes.OWNER["sustain"]). Voiced 3-4
              notes between B-flat 2 and B-flat 4, moving as little as possible from chord to
              chord, keeping its top note where it can, never a semitone against itself or the
              pulse's pool below C5.
  2. PULSE    the pedal figure (blocks.acc_figure, fig_mode="pedal"): one pool of notes taken from
              the "you-co-ded" cell, the same whatever the chord; its mask drifts by one step
              every few bars.
  3. CYCLES   1-3 short cells on unequal periods (cycles.py).
  4. TUNE     rare, in phrases (the sections' tune; tunebank.py).
  5. ENDING   the existing endings and logo.
Optional layers in the palette: "held" (bowed strings over a pad, e.g. at the peak), "sub".

THE CHANGE PLAN (Piece.changes) is data, one entry per change, checked by the dashboard:
    (bar, "in", "held")          a layer enters: a straight 2-bar fade up from that bar line
    (bar, "out", "cycle1")       a layer leaves: a straight 2-bar fade down
    (bar, "register", +1)        the pulse pool moves one scale step up (at most 3 = a fourth)
    (bar, "density", -2)         the pulse mask loses (or gains) that many steps
    (bar, "brightness", 1.3)     the pad's filter opens (x1.3) or closes; +-30 % at most
    (bar, "echo", 0.5)           the echo send on pad and cycles (read by the mix if it has one)
    (bar, "pool", ["Bb4","G4"])  the pulse moves to a new set of notes (a bigger change than register)
    (bar, "family", "bright")    the chords turn (the chords themselves are written in the sections;
                                 this entry only tells the checks a change was meant there)
    (bar, "peak")                the peak (the one place two changes may share a bar line)
Bars are counted from 1 over the whole piece (the ending bar not counted). A change happens on a
bar line, and a layer never switches: it fades over `fade` bars (default 2).

WHY: the research (what-we-learned.md items 1-5) found ad and game composers write the bed first,
keep it steady and change it slowly, one thing every 8-16 s, while variety comes from layers
entering and leaving and from loops of unequal length; never from new notes everywhere.
"""
import hashlib

import numpy as np

import tune as T
from dsp import SR, note

LAYERS = ("sustain", "pulse", "held", "sub")
DEFAULT_POOL = ["Bb4", "G4", "F4", "Eb4"]      # the cell's three notes + the tonic
DEFAULT_MASK = "x.xxx.x.x.xxx.x."              # 10 of 16 steps on
PAD_RANGE = (note("Bb2"), note("Bb4"))
C5 = note("C5")
ROUGH = (1, 11, 13)                            # semitone, major seventh, minor ninth


def _u(*key):
    d = hashlib.sha1(repr(key).encode()).digest()
    return int.from_bytes(d[:8], "little") / 2 ** 64


class BedLine:
    """Everything the bed knows about one render: the global bars, the layers' levels over time
    (from the change plan), the pulse's mask and register at each bar, the pad's voicings."""

    def __init__(self, piece, plans):
        self.piece, self.plans = piece, plans
        # WHY touch 0.40: at 0.30 the pad sat 10 dB under the pulse, so every gap between pulse
        # notes dropped the level 8-10 dB (the first tests): the sustain must hold the floor
        self.cfg = dict(sustain="pad", start=("sustain", "pulse"), cutoff=None, fade=2.0, touch=0.40)
        self.cfg.update(piece.bed or {})
        self.bars = []                              # (bar no, beat, blen, chords)
        for p in plans:
            if p.ending:
                continue
            for b in p.bars:
                self.bars.append((len(self.bars) + 1, b.beat, p.blen, list(b.chords)))
        self.end_beat = plans[-1].beat0                    # where the ending bar starts
        self.land_beat = plans[-1].beat0 + plans[-1].blen
        self.changes = [tuple(c) for c in (piece.changes or [])]
        self._masks = {}
        self.voicing = self._voice()

    # ---- bars and time
    def bar_beat(self, bar_no):
        if bar_no <= len(self.bars):
            return self.bars[max(1, bar_no) - 1][1]
        return self.end_beat

    def bar_no(self, beat):
        k = 1
        for no, b, blen, _ in self.bars:
            if beat >= b - 1e-6:
                k = no
        return k

    def seconds(self, beat):
        return float(self.plans[0].tm.seconds(beat))

    # ---- layers
    def gain(self, layer, beat):
        """0..1: the layer's level at this beat, from the change plan (straight fades). A layer is
        on from the first beat if it is in the bed's `start`, or if it is a cycle the change plan
        never brings "in" (a cycle is written to be heard)."""
        on = layer in self.cfg["start"] or (layer not in LAYERS and not any(
            len(c) > 2 and c[1] == "in" and c[2] == layer for c in self.changes))
        g = 1.0 if on else 0.0
        fade = float(self.cfg["fade"]) * 4.0
        for c in sorted(self.changes, key=lambda c: c[0]):
            if len(c) < 3 or c[1] not in ("in", "out") or c[2] != layer:
                continue
            b0 = self.bar_beat(int(c[0]))
            if beat < b0:
                break
            x = float(np.clip((beat - b0) / fade, 0, 1))
            g = x if c[1] == "in" else 1.0 - x
        return g

    def heard(self, layer):
        """Does this layer sound anywhere?"""
        return layer in self.cfg["start"] or any(len(c) > 2 and c[1] == "in" and c[2] == layer for c in self.changes)

    def silent(self, layer, b, d):
        """Is the layer at zero over the whole span [b, b + d] beats? (then nothing is placed)"""
        return all(self.gain(layer, x) <= 1e-3 for x in np.arange(b, b + d + 0.25, 0.5))

    def first_on(self, layer, b, d):
        """The first beat in [b, b + d) at which the layer is heard (the bar line its fade starts
        on), or None. WHY (audit 2026-11-25, defects 1 and 11): a held line written from bar 1 for a
        layer that fades in at bar 13 was struck at 0 s at zero level; the recording had died
        long before the fade reached it (the peak's strings played 2 voices, not 3), and the note
        log and bar table listed a note nobody hears. Notes now start where the layer does."""
        for x in np.arange(b, b + d, 0.25):
            if self.gain(layer, x) > 1e-3:
                return float(max(b, x - 0.25)) if x > b else float(b)
        return None

    def param(self, what, bar_no, default=0.0):
        """The pulse register (scale steps), density (steps), pad brightness (x) or echo at a bar:
        register/density add up, brightness multiplies, echo is the latest value."""
        v = default
        for c in sorted(self.changes, key=lambda c: c[0]):
            if c[0] > bar_no or len(c) < 3 or c[1] != what:
                continue
            if what in ("register", "density"):
                v += float(c[2])
            elif what == "brightness":
                v *= float(c[2])
            else:
                v = float(c[2])
        return v

    # ---- the pulse's mask (c1): drifts by one step every few bars, seeded; density changes add/remove
    def mask(self, sec, bar_no):
        key = (id(sec), bar_no)
        if key in self._masks:
            return self._masks[key]
        base = list((sec.fig_mask or DEFAULT_MASK).replace(" ", ""))
        if len(base) != 16 or set(base) - set("x."):
            raise ValueError(f"fig_mask {sec.fig_mask!r}: 16 steps of x (play) and . (rest)")
        every, k = sec.fig_mask_walk or (4, 1)
        m = list(base)
        seed = self.piece.seed

        def gap_ok(mm, i):
            # WHY: a drift that leaves two rests in a row opens a hole of 3/4 of a second in the
            # bed (the first recipe B test dropped 10 dB there): never two rests running
            t = mm[:]
            t[i] = "."
            ring = "".join(t) * 2
            return ".." not in ring
        for w in range(1, (bar_no - 1) // max(1, int(every)) + 1):
            for j in range(int(k)):
                i = int(_u(seed, "walk", w, j) * 16)
                on = m.count("x")
                # WHY the density band 6-10 of 16 (toolkit-plan c1): the drift may never thin the
                # pulse into gaps or fill it into a stream
                if m[i] == "x" and on > 6 and gap_ok(m, i):
                    m[i] = "."
                elif m[i] == "." and on < 10:
                    m[i] = "x"
        dens = int(round(self.param("density", bar_no)))
        for j in range(abs(dens)):
            # off-beat steps first: the downbeats of the pattern stay where they are
            cands = [i for i, s in enumerate(m) if s == (".", "x")[dens < 0] and i % 2 == 1]
            cands = cands or [i for i, s in enumerate(m) if s == (".", "x")[dens < 0]]
            if dens < 0:
                cands = [i for i in cands if gap_ok(m, i)]
            if cands:
                i = cands[int(_u(seed, "dens", bar_no, j) * len(cands))]
                m[i] = "x" if dens > 0 else "."
        self._masks[key] = "".join(m)
        return self._masks[key]

    def pool(self, sec, bar_no):
        base = sec.fig_pedal or DEFAULT_POOL
        for c in sorted(self.changes, key=lambda c: c[0]):
            # (bar, "pool", [...]): the pulse moves to a new set of notes (e.g. back down to its
            # usual register once the narrator has stopped)
            if c[1] == "pool" and c[0] <= bar_no:
                base = c[2]
        pool = [note(x) if isinstance(x, str) else int(x) for x in base]
        r = int(round(self.param("register", bar_no)))
        r = int(np.clip(r, -3, 3))
        return [T.scale_step(m, r) if m % 12 in T._SCALE else m for m in pool] if r else pool

    # ---- the pad's voicing (b3): minimum total movement, >= 1 common tone, top held where possible
    def _spans(self):
        out = []
        for no, b, blen, chords in self.bars:
            if len(chords) == 1 or blen < 4:
                out.append([b, blen, chords[0]])
            else:
                out += [[b, 2.0, chords[0]], [b + 2.0, blen - 2.0, chords[1]]]
        ep = self.plans[-1]
        eb = ep.bars[0]
        if ep.blen >= 4 and len(eb.chords) == 2:
            out += [[eb.beat, 2.0, eb.chords[0]], [eb.beat + 2.0, ep.blen - 2.0, eb.chords[1]]]
        else:
            out.append([eb.beat, ep.blen, eb.chords[-1]])
        if self.piece.logo != "none":
            # WHY: the logo lands on E-flat; a pad still holding the ending's B-flat sus rubbed a
            # semitone (A-flat 4) against the logo's own string swell (G4). The pad resolves with it.
            out.append([eb.beat + ep.blen, 8.0, "Eb"])
        merged = []
        for s in out:
            if merged and merged[-1][2] == s[2] and abs(merged[-1][0] + merged[-1][1] - s[0]) < 1e-6:
                merged[-1][1] += s[1]
            else:
                merged.append(s)
        return merged

    def pulse_at(self, beat):
        """The pulse's notes sounding around this beat (its pool after every register and pool
        change), for voicing the pad against them."""
        for p in self.plans:
            if p.ending:
                continue
            if p.beat0 - 1e-6 <= beat < p.beat0 + p.blen * len(p.bars) + 1e-6 and getattr(p.sec, "fig_mode", None) == "pedal":
                return self.pool(p.sec, self.bar_no(beat))
        return []

    def _figure_at(self, beat):
        """The chord figure's reachable notes under this beat (its ladder from fig_floor at the
        ladder indices and written pitches its tokens use), for pad_avoid_figure."""
        import blocks as BL
        for p in self.plans:
            if p.ending or getattr(p.sec, "fig_mode", None) == "pedal" or not getattr(p.sec, "figure", None):
                continue
            if p.beat0 - 1e-6 <= beat < p.beat0 + p.blen * len(p.bars) + 1e-6:
                fl = p.sec.fig_floor
                fl = fl[0] if isinstance(fl, (tuple, list)) else fl
                bar = next((b for b in p.bars if b.beat - 1e-6 <= beat < b.beat + p.blen), p.bars[0])
                c = bar.chords[1] if (len(bar.chords) == 2 and beat - bar.beat >= 2) else bar.chords[0]
                j = int(round((bar.beat - p.beat0) / 4.0))
                bars = BL._fig_bars(p.sec)
                toks = [BL._fig_token(t)[0] for t in bars[j % len(bars)]]
                lad = BL._ladder(c, note(fl) + int(getattr(p.sec, "register", 0) or 0), bool(getattr(p.sec, "fig_open", False)))
                return ([lad[min(int(t) - 1, len(lad) - 1)] for t in set(toks) if t.isdigit()]
                        + [note(t) for t in toks if BL._is_pitch(t)])
        return []

    def _voice(self):
        lo, hi = PAD_RANGE
        # WHY per-piece pad register, voice count and spread (round 11, SONGBOOK rule 9: "the pad
        # three notes, above the figure's top note"): measured on round 10's purple, the pad sat
        # Eb3-G4 right on top of the chord figure (B-flat 3 to E-flat 4), so two layers filled the
        # 150-500 Hz band ("notes mush together"). A piece may now ask, through Piece.bed, for
        # pad_range=("F4", "C5"), pad_voices=3, a narrower pad_span for a close 3-note voicing,
        # and pad_under_tune=True (no pad note above a tune note sounding over it: Rule 1.2).
        # Every key is optional; without them the voicing is exactly as before (other films unchanged).
        if self.cfg.get("pad_range"):
            lo, hi = (note(x) if isinstance(x, str) else int(x) for x in self.cfg["pad_range"])
        voices = self.cfg.get("pad_voices") or (4, 3)
        voices = (int(voices),) if isinstance(voices, (int, float)) else tuple(int(v) for v in voices)
        span_lo, span_hi = self.cfg.get("pad_span") or (9, 19)
        under_tune = bool(self.cfg.get("pad_under_tune"))
        # WHY pad_avoid_figure (round 11, "Make it mine"): the semitone/7th/9th check ran only
        # against the PEDAL pulse's pool, so with the chord figure the pad could hold D4 under the
        # figure's E-flat 4 (measured: the second most frequent rub in the round-10 sketch). With it,
        # the figure's reachable notes (blocks._ladder) are checked the same way.
        avoid_fig = bool(self.cfg.get("pad_avoid_figure"))
        pad_want = {note(x + "4") % 12 if isinstance(x, str) else int(x) % 12 for x in (self.cfg.get("pad_want") or ())}
        prev = None
        out = []
        # WHY (v4, the unity rebuild): the pad was voiced as an Eb3/Bb3 drone with the root left
        # out, and the tune's held F5 sat over a pad with no F in it (3 of 8 in the every-bar clip):
        # a tune "laid on top" of a bed not written for it. Woven, every held tune note's pitch
        # class and the chord's root are asked of the voicing (a strong preference, not a hope).
        woven = getattr(self.piece, "style", "") == "v4"
        held = [(bar.beat + bb, int(m) % 12) for p in self.plans for bar in p.bars
                for bb, m, d, canon, _ in bar.tune if canon[0] != "logo" and d >= 1.5 - 1e-6] if woven else []
        tune_spans = [(bar.beat + bb, bar.beat + bb + d, int(m)) for p in self.plans for bar in p.bars
                      for bb, m, d, canon, _ in bar.tune if canon[0] != "logo"] if under_tune else []
        for beat, beats, chord in self._spans():
            # the pulse's notes over this whole span (a register change may fall inside it)
            pulse = sorted({m for x in np.arange(beat, beat + beats, 2.0) for m in self.pulse_at(x) if m < C5})
            if avoid_fig:
                pulse = sorted(set(pulse) | {m for x in np.arange(beat, beat + beats, 2.0) for m in self._figure_at(x)})
            tones = T.CHORD_TONES[chord]
            bass = note(T.V[chord]["root"])
            cands = [m for m in range(lo, hi + 1) if m % 12 in tones]
            best = None
            # every 3- and 4-note choice in range; small search (at most ~15 candidates)
            import itertools
            # the lowest tune note sounding anywhere over this span (pad_under_tune)
            tlow = min((m for a, z, m in tune_spans if a < beat + beats - 1e-6 and z > beat + 1e-6), default=None)
            for n in voices:
                for combo in itertools.combinations(cands, n):
                    # WHY these spacings: low close intervals are mud (the "low interval limit":
                    # nothing closer than a major third below G3), and a pad wider than a 12th
                    # stops sounding like one chord
                    if combo[-1] - combo[0] > span_hi or combo[-1] - combo[0] < span_lo:
                        continue
                    if any(y - x < (4 if x < note("G3") else 2) for x, y in zip(combo, combo[1:])):
                        continue
                    if any(abs(x - y) in ROUGH for x, y in itertools.combinations(combo, 2)):
                        continue
                    if any(abs(x - q) in ROUGH for x in combo for q in pulse if x < C5):
                        continue
                    # nor against the bass the pulse plays under this chord (fig_bass): a major
                    # seventh held over the root below C5 grinds as much as a semitone
                    if any(abs(x - bass) in ROUGH for x in combo):
                        continue
                    pcs = {m % 12 for m in combo}
                    root = T.root_of(chord)
                    cost = 0.0
                    # recognisable: the third (or the sus note), and not two of the same pitch class
                    third = tones & {(root + 3) % 12, (root + 4) % 12}
                    need = third or (tones & {(root + 5) % 12, (root + 2) % 12})
                    if not pcs & need:
                        cost += 12
                    cost += 2.0 * (n - len(pcs))
                    if prev is not None:
                        cost += sum(min(abs(x - y) for y in prev) for x in combo)
                        cost += 0 if set(combo) & set(prev) else 8
                        cost += 0 if combo[-1] == prev[-1] else 2.5
                    else:
                        cost += abs(combo[-1] - note("G4")) * 0.5 + abs(combo[0] - note("Eb3")) * 0.3
                    cost += (4 - n) * 1.5
                    if pad_want:
                        # WHY pad_want (round 12, "voice"; opt-in through Piece.bed): the music is
                        # built around a narrator, and the note her sentences come to rest on should
                        # be a steady note of the chord she lands over (sounding well above her)
                        cost += 20.0 * len((pad_want & set(T.CHORD_TONES[chord])) - pcs)
                    if woven:
                        want = {pc for b0, pc in held if beat - 1e-6 <= b0 < beat + beats} & set(T.CHORD_TONES[chord] | {root})
                        cost += 20.0 * len(want - pcs)
                        cost += 0.0 if root in pcs else 6.0
                    if tlow is not None:
                        # a pad note above the tune would take the top voice for that moment (a
                        # unison is the tune's own pitch in the bed, which Rule 1.3 asks for)
                        cost += 20.0 * sum(1 for x in combo if x > tlow)
                    if best is None or cost < best[0]:
                        best = (cost, combo)
            if best is None:
                combo = tuple(sorted({T.scale_step(note("Eb3"), 0)}))
            else:
                combo = best[1]
            out.append((beat, beats, chord, list(combo)))
            prev = combo
        return out

    def pad_at(self, beat):
        for b, n, c, ms in self.voicing:
            if b - 1e-6 <= beat < b + n:
                return ms
        return []


def play(band, plans, piece):
    """Play the bed's sustain, its optional layers and the cycles; apply the layer fades."""
    import cycles as CY
    bl = band.bedline
    cfg = bl.cfg
    kind = cfg.get("sustain") or "pad"
    land = bl.land_beat
    info = dict(sustain=kind, voicing=[(round(b, 2), c, [_nm(m) for m in ms]) for b, n, c, ms in bl.voicing])
    # 1. SUSTAIN: one line per voice; a note common to two chords is held through (no re-attack)
    lines = {}
    tail_beats = (piece.length - bl.seconds(land)) * plans[-1].tm.bpm_at(land) / 60.0
    # WHY pad_hold_common (round 11 purple review, 2026-11-27; opt-in through Piece.bed, other films
    # unchanged): lines were paired by sorted position, so when a voicing shifted (F4 G4 B-flat 4 ->
    # G4 B-flat 4 C5) or changed from 2 to 3 notes, the shared G4 and B-flat 4 moved to another
    # voice: the old one let go (fast, under pad_handover "clean") and the new one swelled in over
    # 1.2 s, so a note common to both chords dipped 3-5 dB at the change instead of being held, as
    # the line above promises. With the switch on, a note already sounding keeps its own line.
    hold_common = bool(cfg.get("pad_hold_common"))
    for b, n, c, ms in bl.voicing:
        # the pad rings on under the logo (its own release then the file's last-second fade)
        end = min(b + n, land + max(0.0, tail_beats - 1.0))
        if hold_common:
            todo = sorted(ms)
            ending = {v: L for v, L in lines.items() if abs(L[-1][0] + L[-1][2] - b) < 1e-6}
            for m in list(todo):
                v = next((v for v, L in ending.items() if L[-1][1] == m), None)
                if v is not None:
                    ending[v][-1][2] = end - ending[v][-1][0]
                    del ending[v]
                    todo.remove(m)
            for m in todo:
                # a moving note continues the free line nearest in pitch (keeps its pan and its
                # hand-over rule), or starts a new line
                v = min(ending, key=lambda v: abs(ending[v][-1][1] - m), default=None)
                if v is None:
                    v = max(lines, default=-1) + 1
                    lines[v] = []
                else:
                    del ending[v]
                lines[v].append([b, m, end - b])
            continue
        for v, m in enumerate(sorted(ms)):
            L = lines.setdefault(v, [])
            if L and L[-1][1] == m and abs(L[-1][0] + L[-1][2] - b) < 1e-6:
                L[-1][2] = end - L[-1][0]
            else:
                L.append([b, m, end - b])
    # WHY "ring" has its own bus (audit 2026-11-25): on the pad bus the pedalled piano took the
    # saw pad's fixed-gain calibration, centre cut and echo; it is a piano and is set as one
    sus_bus = {"pad": "pad", "ring": "ring", "held": "bowed"}[kind]
    cut = cfg.get("cutoff")
    if cut is None:
        try:                                     # the sound builder's pad colour (engine/options.py)
            import options
            cut = float(options.get("pad_cutoff", piece))
        except (ImportError, KeyError):
            cut = 900.0
    try:
        import options
        handover = options.get("pad_handover", piece)
    except (ImportError, KeyError):
        handover = "tail"
    for v, L in lines.items():
        for i, (b, m, d) in enumerate(L):
            b1 = bl.first_on("sustain", b, d)
            if b1 is None:
                continue
            b, d = b1, d - (b1 - b)
            # WHY no overlap into a step: a voice moving by a semitone or tone (a suspension
            # resolving) hands over at the bar line; overlapped, the two notes rub
            nxt = L[i + 1][1] if i + 1 < len(L) else None
            ov = 0.0 if (nxt is not None and abs(nxt - m) <= 2) else 0.25
            bright = bl.param("brightness", bl.bar_no(b), 1.0)
            rel = None
            if handover == "clean":
                # WHY (2026-11-27, pad_handover "clean", v4): the "no overlap" above stopped the
                # written note at the change, but the pad's 2.2 s release kept it sounding: measured on
                # Make it mine, a pad G4 rang on under the next chord's A-flat 4 (and D4 under E-flat 4)
                # for a third of the film, the main "clash" the owner heard. When the next chord holds
                # a note that rubs against this one (a semitone, a tone, a major 7th or minor 9th
                # away, in ANY voice), this note lets go in 0.35 s; elsewhere the long release stays
                after = bl.pad_at(b + d + 1e-3)
                if any(abs(x - m) in (1, 2, 11, 13) for x in after if x != m):
                    rel, ov = 0.35, 0.0
            if kind == "pad":
                # WHY the slight overlap (0.25 beat): the release of one note and the attack of the
                # next cross-fade, so a voice moving to a new pitch never leaves a hole
                band.pad(b, m, d + ov, cfg["touch"], cutoff=cut * bright,
                         p=(-0.3, 0.3, -0.12, 0.12)[v % 4], release=rel)
            elif kind == "held":
                band.bow("vla" if m < note("D4") else "vln", b, m, d + 0.15, 0.16, 0.16, p=(-0.35, 0.35, 0.0, 0.15)[v % 4],
                         bus="bowed", attack=min(1.2, band.secs(b, 2)), release=0.6)
    if kind == "ring":
        # the pedalled piano ring: one soft rolled chord per chord, its upper notes touched again
        # halfway through a long chord so the sound never dies away
        for b, n, c, ms in bl.voicing:
            if bl.silent("sustain", b, n) or b >= land:
                continue
            for q, m in enumerate(sorted(ms)):
                band.piano("ring", b + 0.03 * q, m, n, 0.24, tone=-0.3,
                           pedal=True, p=-0.05, role="sustain")
            if n >= 4:
                for q, m in enumerate(sorted(ms)[-2:]):
                    band.piano("ring", b + n / 2 + 0.03 * q, m, n / 2, 0.18,
                               tone=-0.3, pedal=True, p=-0.05, role="sustain")
    # 2. HELD STRINGS as an extra layer (over a pad or ring), and the SUB
    if bl.heard("held") and kind != "held":
        # WHY the pad's own voicing (its lower three notes): strings voiced separately rubbed a
        # semitone against the pad (G3 against A-flat 3 in the first test)
        for v in range(3):
            line = []
            for b, n, c, ms in bl.voicing:
                m = sorted(ms)[min(v, len(ms) - 1)]
                if line and line[-1][1] == m and abs(line[-1][0] + line[-1][2] - b) < 1e-6:
                    line[-1][2] += n
                else:
                    line.append([b, m, n])
            for b, m, d in line:
                if b >= land:
                    continue
                b1 = bl.first_on("held", b, min(d, land - b))
                if b1 is None:
                    continue
                d = min(d, land - b) - (b1 - b)
                b = b1
                band.bow("vla" if m < note("D4") else "vln", b, m, d + 0.15, 0.15, 0.15,
                         p=(-0.35, 0.35, 0.0)[v], bus="bowed", attack=min(1.0, band.secs(b, 2)), release=0.5)
    if bl.heard("sub"):
        for b, n, c, ms in bl.voicing:
            if b >= land:
                continue
            b1 = bl.first_on("sub", b, min(n, land - b))
            if b1 is None:
                continue
            band.sub(b1, note(T.V[c]["sub"]), min(n, land - b) - (b1 - b) - 0.05, 0.55, fin=0.0)
    # 3. CYCLES
    # WHY whole phrases (toolkit-plan a3: "cycles count as one group with the tune: they never
    # sound in the same half-bar as a tune PHRASE"): a cycle note under a held tune note sat above
    # it and took the top voice
    tn = sorted((bar.beat + bb, bar.beat + bb + d) for p in plans for bar in p.bars
                for bb, m, d, canon, _ in bar.tune if canon[0] != "logo")
    tune_hb = set()
    ph = None
    for a, z in tn + [(1e9, 1e9)]:
        if ph and a - ph[1] > 1.0:
            for h in range(int(ph[0] // 2), int(np.ceil(ph[1] / 2)) + 1):
                tune_hb.add(h)
            ph = None
        if a < 1e8:
            ph = [a, z] if ph is None else [ph[0], max(ph[1], z)]
    speech = [list(x) for x in (getattr(piece, "speech", []) or [])]
    # WHY cycle_pause (recipe C): a cell dropped into a 0.3 s breath is a note "oddly thrown in"
    # (round 7); under a narrator a cycle may only speak in pauses of `cycle_pause` seconds or more
    cp = float(cfg.get("cycle_pause", 0.0) or 0.0)
    if cp and speech:
        merged = [speech[0]]
        for a, z in speech[1:]:
            if a - merged[-1][1] < cp:
                merged[-1][1] = z
            else:
                merged.append([a, z])
        speech = merged
    peak_beat = _beat_at(plans, piece.peak) if piece.peak else None
    guards = dict(
        tune_halfbar=lambda b: int(b // 2) in tune_hb,
        speaking=lambda b: any(a - 0.05 <= bl.seconds(b) <= z + 0.05 for a, z in speech),
        near_peak=lambda b: peak_beat is not None and abs(b - peak_beat) < 1.0,
        pad=bl.pad_at,
        gain=bl.gain,
        pulse=bl.pulse_at,
    )
    cyc = list(piece.cycles or [])
    for i, c in enumerate(cyc):
        if not c.name:
            c.name = f"cycle{i + 1}"
    notes, dropped = CY.placed(cyc, bl.end_beat, piece.seed, guards) if cyc else ([], [])
    # WHY the cycle's index for its side (audit 2026-11-25, defect 4): hash(name) changes in every
    # Python process (string hashing is randomised and `python -I` ignores PYTHONHASHSEED), so two
    # renders of the same piece panned the cycles differently and were not repeatable
    names = [c.name for c in cyc]
    for n in notes:
        m, touch = n["m"], n["touch"]
        tone = -0.3
        if n["voice"] == "bell":
            m, touch, tone = m + 12, touch * 0.8, -0.5
        band.piano("cycle", n["beat"], m, n["dur"], touch, tone=tone, pedal=False,
                   p=(0.3 if names.index(n["name"]) % 2 else -0.3), role="cycle")
        band.log[-1]["cyc"] = n["name"]          # which cycle (the change-plan gauge reads it)
    # WHIMSY (recipe C, storybook): a bell-like high double of the TUNE (toolkit-plan a3: "doubling
    # the motif only, in <= 1/3 of its statements"), on the first of every three phrases, so at
    # least the first. WHY a double of the tune and not a cycle (audit 2026-11-25, defect 5): as a
    # cycle it could only speak in her pauses of a second or more and placed 0 notes in the worked
    # example; the motif's own statements are where the plan puts it.
    nwh = 0
    if cfg.get("whimsy"):
        tnotes = sorted((bar.beat + bb, int(m), d) for p in plans for bar in p.bars
                        for bb, m, d, canon, _ in bar.tune if canon[0] != "logo")
        phs, cur = [], []
        for a, m, d in tnotes:
            if cur and a - (cur[-1][0] + cur[-1][2]) > 1.0:
                phs.append(cur)
                cur = []
            cur.append((a, m, d))
        if cur:
            phs.append(cur)
        for k, ph in enumerate(phs):
            if k % 3:
                continue
            for a, m, d in ph:
                band.piano("double", a, m + 12, d, 0.18, tone=-0.5, pedal=False, p=0.25, role="double")
                nwh += 1
    info["whimsy"] = nwh
    info["cycles"] = dict(placed=len(notes), dropped=dropped, coprime=CY.coprime(cyc) if cyc else (True, []),
                          duty={c.name: round(c.duty(), 2) for c in cyc})
    # 4. THE FADES: each layer's bus follows the change plan (straight lines, never a switch)
    if not band.dry:
        t = np.arange(band.n) / SR
        grid = np.arange(0.0, bl.land_beat + 64, 0.25)
        secs = np.array([bl.seconds(b) for b in grid])
        for layer, bus in (("sustain", sus_bus), ("held", "bowed"), ("sub", "sub")):
            if layer == "held" and kind == "held":
                continue
            if not (bl.heard(layer) or layer == "sustain"):
                continue
            g = np.array([bl.gain(layer, b) for b in grid])
            # after the landing the layer keeps its last level (the logo's own swell takes over)
            env = np.interp(t, secs, g)
            band.bus[bus] *= env[:, None]
    info["changes"] = [dict(bar=c[0], what=c[1], arg=(c[2] if len(c) > 2 else None),
                            t=round(bl.seconds(bl.bar_beat(int(c[0]))), 2)) for c in bl.changes]
    band.bed_info = info
    band.echo_curve = [(round(bl.seconds(bl.bar_beat(int(c[0]))), 3), float(c[2])) for c in bl.changes
                       if len(c) > 2 and c[1] == "echo"]
    return info


def _beat_at(plans, t):
    tm = plans[0].tm
    lo, hi = 0.0, plans[-1].beat0 + plans[-1].blen + 16
    for _ in range(60):
        mid = 0.5 * (lo + hi)
        if tm.seconds(mid) < t:
            lo = mid
        else:
            hi = mid
    return 0.5 * (lo + hi)


def _nm(m):
    return f"{['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'][m % 12]}{m // 12 - 1}"
