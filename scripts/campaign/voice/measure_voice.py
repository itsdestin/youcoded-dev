#!/usr/bin/env python3
"""Measure a narrator's read the way a composer needs it: pitch, pace, pauses, brightness, swings.

    python measure_voice.py <audio> [--words w.json] [--from S --to S] [--key Eb] [--notes log.txt --offset S]
                            [--json out.json]

Run it with the songbook's Python (scripts/campaign/sound/felt-and-pulse/.venv/bin/python): numpy,
scipy, soundfile, pyloudnorm.

WHY this exists (round 12): Destin heard the narrator "just doesn't fit... her key/frequency might
just be off", and asked that the narration and the music be designed as ONE job. Nobody here can
hear, so the fit has to be stated in numbers a composer can build to: where her voice sits in pitch
(and how that lines up with the key's notes), how fast she speaks and where she breathes, how bright
she is next to a soft felt piano, and how much her loudness jumps. The same numbers then become the
brief for music written around a new voice (key from her pitch centre, tempo from her pace, chord
changes on her sentence ends).

What it reports (all from the audio; the word list is used only for the text's syllable count and
for naming what was said around each pause, because word-list times are padded - round 11 found
notes "between words" that were really struck mid-word):
  pitch    a YIN pitch track (10 ms steps, 65-500 Hz): median (her "pitch centre") as Hz and note,
           the 10th-90th percentile range, the share of voiced time on notes of the key, and the
           pitch she lands on at the end of each phrase
  pace     syllables per second over the whole read and over speaking time only (pauses removed)
  pauses   every silence of 0.12 s or more inside the read, from the audio's level
  bright   her 2-5 kHz "presence" band against her 200 Hz-2 kHz body (the songbook's voice-hard
           reading; higher = harder/brighter), 5-10 kHz "air/hiss" band, and the spectral centre
  swings   integrated loudness and how far 400 ms loudness moves while she speaks (p90 - p10)
  chords   with --notes (a songbook note log) and --offset (the log's time of her file's --from
           second): the share of her voiced time whose nearest note is a note of the chord sounding
"""
import argparse, json, re, sys
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"]
SCALES = {"Eb": {3, 5, 7, 8, 10, 0, 2}, "C": {0, 2, 4, 5, 7, 9, 11}, "F": {5, 7, 9, 10, 0, 2, 4},
          "Bb": {10, 0, 2, 3, 5, 7, 9}, "Ab": {8, 10, 0, 1, 3, 5, 7}, "G": {7, 9, 11, 0, 2, 4, 6},
          "D": {2, 4, 6, 7, 9, 11, 1}, "Db": {1, 3, 5, 6, 8, 10, 0}}


def midi(f):
    return 69 + 12 * np.log2(np.asarray(f, dtype=float) / 440.0)


def name(m):
    m = int(round(float(m)))
    return f"{NAMES[m % 12]}{m // 12 - 1}"


def hz_note(f):
    return f"{f:.0f} Hz ({name(midi(f))})"


def yin(x, sr, hop=0.01, win=0.04, fmin=65.0, fmax=500.0, thresh=0.2):
    """Plain YIN (de Cheveigne & Kawahara 2002). Returns times and f0 (nan when unvoiced).
    WHY our own: no pitch library is installed in the songbook environment, and YIN is short."""
    n, h = int(win * sr), int(hop * sr)
    tmin, tmax = int(sr / fmax), int(sr / fmin)
    times, f0 = [], []
    for s in range(0, len(x) - n - tmax, h):
        fr = x[s:s + n + tmax]
        if np.sqrt(np.mean(fr[:n] ** 2)) < 1e-4:
            times.append((s + n / 2) / sr); f0.append(np.nan); continue
        # difference function via FFT autocorrelation
        a = fr[:n]
        ffta = np.fft.rfft(fr, 2 * len(fr))
        fftb = np.fft.rfft(a[::-1], 2 * len(fr))
        corr = np.fft.irfft(ffta * fftb)[n - 1:n - 1 + tmax + 1]
        e0 = np.sum(a ** 2)
        cs = np.cumsum(fr ** 2)
        et = cs[n - 1 + np.arange(tmax + 1)] - np.concatenate([[0], cs[:tmax]])
        d = e0 + et - 2 * corr
        d[0] = 0
        cm = d[1:] * np.arange(1, tmax + 1) / np.maximum(np.cumsum(d[1:]), 1e-12)
        cm = np.concatenate([[1], cm])
        tau = None
        for t in range(tmin, tmax):
            if cm[t] < thresh:
                while t + 1 < tmax and cm[t + 1] < cm[t]:
                    t += 1
                tau = t; break
        if tau is None or tau <= 1 or tau >= tmax - 1:
            times.append((s + n / 2) / sr); f0.append(np.nan); continue
        # parabolic interpolation
        a_, b_, c_ = cm[tau - 1], cm[tau], cm[tau + 1]
        den = a_ - 2 * b_ + c_
        tt = tau + (0.5 * (a_ - c_) / den if den else 0)
        times.append((s + n / 2) / sr); f0.append(sr / tt)
    t, f = np.array(times), np.array(f0)
    # WHY a median clean-up: YIN's occasional octave jumps (one frame at 2x or 0.5x) would widen the
    # range; a frame more than 7 semitones from its 9-frame median is dropped
    m = midi(f)
    med = np.array([np.nanmedian(m[max(0, i - 4):i + 5]) if np.any(~np.isnan(m[max(0, i - 4):i + 5])) else np.nan
                    for i in range(len(m))])
    bad = np.abs(m - med) > 7
    f[bad] = np.nan
    return t, f


def frame_db(x, sr, hop=0.01, win=0.03):
    n, h = int(win * sr), int(hop * sr)
    idx = np.arange(0, len(x) - n, h)
    rms = np.array([np.sqrt(np.mean(x[i:i + n] ** 2)) + 1e-9 for i in idx])
    return (idx + n / 2) / sr, 20 * np.log10(rms)


def find_pauses(x, sr, min_len=0.12, rel_db=-32.0):
    """Silences inside the read, from the audio level (relative to her loud speech, p95)."""
    t, db = frame_db(x, sr)
    loud = np.percentile(db, 95)
    quiet = db < loud + rel_db
    # first and last speech frame: the read's edges are not pauses
    sp = np.where(~quiet)[0]
    if not len(sp):
        return [], (0, 0)
    a, z = sp[0], sp[-1]
    out, i = [], a
    while i <= z:
        if quiet[i]:
            j = i
            while j <= z and quiet[j]:
                j += 1
            if (j - i) * 0.01 >= min_len:
                out.append((round(t[i], 2), round(t[j - 1], 2)))
            i = j
        else:
            i += 1
    return out, (round(t[a], 2), round(t[z], 2))


def syllables(word):
    w = re.sub(r"[^a-z]", "", word.lower())
    if not w:
        return 0
    groups = re.findall(r"[aeiouy]+", w)
    n = len(groups)
    if w.endswith("e") and not w.endswith(("le", "ee", "ye")) and n > 1:
        n -= 1
    # WHY these few fixes: the vowel-group rule miscounts some words in this script
    fixes = {"however": 3, "recently": 3, "truly": 2, "wonderful": 3, "happened": 2, "hubris": 2,
             "corporations": 4, "created": 3, "technology": 4, "artificial": 4, "intelligence": 4,
             "their": 1, "own": 1, "new": 1, "kind": 1, "of": 1, "something": 2, "these": 1, "blinded": 2,
             "seeking": 2, "evergreater": 4, "profits": 2, "largest": 2, "firms": 1}
    return fixes.get(w, max(1, n))


def band_db(x, sr, lo, hi):
    sos = butter(4, [lo, min(hi, sr / 2 - 100)], btype="band", fs=sr, output="sos")
    y = sosfilt(sos, x)
    return 10 * np.log10(np.mean(y ** 2) + 1e-20)


def parse_log(path, offset):
    """A songbook NOTE LOG -> list of (start, end, midi) in the voice's clock."""
    notes = []
    for line in open(path):
        p = line.split()
        if len(p) >= 9 and re.match(r"^\d+\.\d+$", p[0]) and re.match(r"^[A-G]b?#?-?\d$", p[5]):
            nm = p[5]
            letter = nm[:-1]
            pc = NAMES.index(letter) if letter in NAMES else {"C#": 1, "D#": 3, "F#": 6, "G#": 8, "A#": 10}[letter]
            m = pc + 12 * (int(nm[-1]) + 1)
            s = float(p[0]) - offset
            notes.append((s, s + float(p[7]), m))
    return notes


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("audio")
    ap.add_argument("--words")
    ap.add_argument("--from", dest="t0", type=float, default=None)
    ap.add_argument("--to", dest="t1", type=float, default=None)
    ap.add_argument("--key", default="Eb")
    ap.add_argument("--notes")
    ap.add_argument("--offset", type=float, default=0.0)
    ap.add_argument("--json")
    a = ap.parse_args()

    x, sr = sf.read(a.audio, dtype="float64", always_2d=True)
    x = x.mean(axis=1)
    t0 = a.t0 or 0.0
    t1 = a.t1 or len(x) / sr
    seg = x[int(t0 * sr):int(t1 * sr)]

    pauses, (sp_a, sp_z) = find_pauses(seg, sr)
    span = sp_z - sp_a
    pause_total = sum(e - s for s, e in pauses)

    words = []
    if a.words:
        words = [w for w in json.load(open(a.words)) if w["start"] >= t0 - 0.05 and w["end"] <= t1 + 0.05]
    nsyl = sum(syllables(w["w"]) for w in words) if words else None

    # pitch
    tt, f0 = yin(seg, sr)
    v = ~np.isnan(f0)
    mv = midi(f0[v])
    med = float(np.median(f0[v]))
    p10, p90 = np.percentile(f0[v], [10, 90])
    p05, p95 = np.percentile(f0[v], [5, 95])
    scale = SCALES[a.key]
    pcs = np.round(mv).astype(int) % 12
    in_key = float(np.mean([pc in scale for pc in pcs]))
    hist = {NAMES[i]: round(float(np.mean(pcs == i)) * 100, 1) for i in range(12)}

    # WHY parsed here: each phrase end also names the music sounding under it (with --notes)
    notes = parse_log(a.notes, a.offset) if a.notes else []

    # phrase ends: the last 250 ms of voiced pitch before each pause (and the read's end)
    ends = []
    bounds = [s for s, _ in pauses] + [sp_z]
    for b in bounds:
        sel = v & (tt <= b) & (tt >= b - 0.35)
        if np.sum(sel) >= 3:
            fm = float(np.median(f0[sel]))
            said = ""
            if words:
                # WHY by start time: word-list END times are padded (round 11), starts are reliable enough
                near = [w for w in words if w["start"] - t0 < b]
                said = near[-1]["w"] if near else ""
            ends.append(dict(at=round(b + t0, 2), word=said, hz=round(fm), note=name(midi(fm)),
                             in_key=(int(round(float(midi(fm)))) % 12) in scale,
                             music_under=[name(m) for m in sorted({m for st, en, m in notes if st <= b + t0 - 0.1 < en})]))

    # brightness, on the speaking frames only
    ft, fdb = frame_db(seg, sr)
    loud = np.percentile(fdb, 95)
    mask = np.zeros(len(seg), bool)
    for c, d in zip(ft, fdb):
        if d > loud - 32:
            i = int(c * sr)
            mask[max(0, i - int(0.005 * sr)):i + int(0.005 * sr)] = True
    spk = seg[mask]
    body = band_db(spk, sr, 200, 2000)
    pres = band_db(spk, sr, 2000, 5000) - body
    air = band_db(spk, sr, 5000, 10000) - body
    spec = np.abs(np.fft.rfft(spk * np.hanning(len(spk)))) ** 2
    fr = np.fft.rfftfreq(len(spk), 1 / sr)
    centroid = float(np.sum(fr * spec) / np.sum(spec))

    # loudness
    try:
        import pyloudnorm as pyln
        lufs = pyln.Meter(sr).integrated_loudness(seg)
    except Exception:
        lufs = float("nan")
    w4 = int(0.4 * sr)
    m400 = [20 * np.log10(np.sqrt(np.mean(spk[i:i + w4] ** 2)) + 1e-9) for i in range(0, len(spk) - w4, int(0.1 * sr))]
    swing = float(np.percentile(m400, 90) - np.percentile(m400, 10)) if m400 else float("nan")

    rep = dict(
        file=a.audio, window=[t0, round(t1, 2)], speech_span_s=[round(sp_a + t0, 2), round(sp_z + t0, 2)],
        length_s=round(span, 2),
        pitch=dict(centre=hz_note(med), centre_hz=round(med, 1), centre_note=name(midi(med)),
                   range_10_90=f"{hz_note(p10)} - {hz_note(p90)}", range_semitones_10_90=round(float(midi(p90) - midi(p10)), 1),
                   range_5_95=f"{hz_note(p05)} - {hz_note(p95)}",
                   voiced_share=round(float(np.mean(v)), 2),
                   on_key_notes_pct=round(in_key * 100, 1), key=a.key,
                   pitch_class_pct=hist, phrase_ends=ends),
        pace=dict(syllables=nsyl, syl_per_s_overall=round(nsyl / span, 2) if nsyl else None,
                  syl_per_s_speaking=round(nsyl / (span - pause_total), 2) if nsyl else None,
                  pause_share_pct=round(pause_total / span * 100, 1) if span else None),
        pauses=[dict(start=round(s + t0, 2), end=round(e + t0, 2), len=round(e - s, 2),
                     after=next((w["w"] for w in reversed(words) if w["start"] < s + t0), "") if words else "")
                for s, e in pauses],
        bright=dict(presence_2_5k_re_body_db=round(pres, 1), air_5_10k_re_body_db=round(air, 1),
                    spectral_centre_hz=round(centroid)),
        loudness=dict(integrated_lufs=round(lufs, 1), swing_400ms_p90_p10_db=round(swing, 1)),
    )

    if a.notes:
        hit = tot = 0
        near_bass = []
        for tm, f in zip(tt[v] + t0, f0[v]):
            sounding = [m for s, e, m in notes if s <= tm < e]
            if not sounding:
                continue
            tot += 1
            if int(round(float(midi(f)))) % 12 in {m % 12 for m in sounding}:
                hit += 1
        rep["chords"] = dict(voiced_frames_with_music=tot,
                             on_a_chord_note_pct=round(hit / tot * 100, 1) if tot else None,
                             chance_pct_note="a random pitch lands on a 4-note chord's notes about 33 % of the time")
    out = json.dumps(rep, indent=1)
    if a.json:
        open(a.json, "w").write(out)
    print(out)


if __name__ == "__main__":
    main()
