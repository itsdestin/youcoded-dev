"""ears_dsp: signal measurements on the RENDERED sound (not the note list).

Part of `ears.py`. Everything here works on audio decoded from the delivered file, so reverb
tails, synth detune and echoes count the way a listener hears them. Each function returns plain
numbers; `ears.py` turns them into words. Nothing here is a judgement: these are evidence.

Methods (all standard, all local):
- key and tonal clarity: Krumhansl-Kessler key profiles correlated with a constant-Q chroma
  (librosa), globally and in 3 s windows;
- chords: chroma matched to chord templates on the beat;
- sensory roughness: the Plomp-Levelt curve in Sethares' parameterisation, summed over the
  strongest spectral peaks of each 100 ms frame, level-normalised and expressed against a plain
  E-flat major triad measured the same way;
- pulse: onset-envelope autocorrelation and beat-interval regularity (librosa);
- repetition: a beat-synchronous self-similarity (recurrence) matrix and a checkerboard novelty
  curve;
- spectral balance and dynamics: band energy shares, short-term loudness swing.
"""
import subprocess

import numpy as np
from scipy import signal

SR = 22050          # analysis rate (plenty for pitch/tonal work, half the cost of 44.1k)
SR_HI = 44100       # rate for roughness and band shares (needs the top octave)

NOTE = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"]
# Krumhansl-Kessler probe-tone profiles (1982), the textbook key-finding weights.
KK_MAJ = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
KK_MIN = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
MAJ_SCALE = np.array([0, 2, 4, 5, 7, 9, 11])
MIN_SCALE = np.array([0, 2, 3, 5, 7, 8, 10])       # natural minor


def decode(path, sr, mono=True):
    """Decode any audio or video file with ffmpeg to float32. WHY ffmpeg rather than a Python
    reader: the clips are mp4/mp3/wav mixed; ffmpeg reads all of them the same way."""
    cmd = ["ffmpeg", "-v", "error", "-i", str(path), "-vn", "-ac", "1" if mono else "2",
           "-ar", str(sr), "-f", "f32le", "-"]
    raw = subprocess.run(cmd, check=True, capture_output=True).stdout
    y = np.frombuffer(raw, dtype=np.float32).copy()
    return y if mono else y.reshape(-1, 2)


def key_name(k):
    return NOTE[k % 12] + (" major" if k < 12 else " minor")


def scale_of(k):
    root = k % 12
    return (root + (MAJ_SCALE if k < 12 else MIN_SCALE)) % 12


def _key_corr(chroma_vec):
    """Correlation of a 12-bin chroma vector with all 24 keys (0-11 major, 12-23 minor)."""
    out = np.zeros(24)
    for r in range(12):
        out[r] = np.corrcoef(chroma_vec, np.roll(KK_MAJ, r))[0, 1]
        out[12 + r] = np.corrcoef(chroma_vec, np.roll(KK_MIN, r))[0, 1]
    return np.nan_to_num(out)


_CHROMA = {}


def chroma(y, sr=SR, hop=512):
    # WHY a one-entry memo: tonal(), harmony() and structure() all need the same chroma, and the
    # harmonic/percussive split inside it is the slowest signal step.
    key = (id(y), len(y), sr, hop)
    if key not in _CHROMA:
        _CHROMA.clear()
        _CHROMA[key] = _chroma(y, sr, hop)
    return _CHROMA[key]


def _chroma(y, sr=SR, hop=512):
    import librosa
    # WHY harmonic part only: drum-like attacks and noise smear chroma; the felt piano's
    # hammer thump would otherwise read as every pitch at once.
    yh = librosa.effects.harmonic(y, margin=2.0)
    c = librosa.feature.chroma_cqt(y=yh, sr=sr, hop_length=hop, bins_per_octave=36)
    rms = librosa.feature.rms(y=yh, hop_length=hop)[0]
    n = min(c.shape[1], len(rms))
    return c[:, :n], rms[:n], hop / sr


def tonal(y, sr=SR):
    """Key, how clearly the music states it, how steady it stays, and how much sound sits on
    notes outside its scale."""
    c, rms, dt = chroma(y, sr)
    w = rms / (rms.max() + 1e-12)
    total = (c * w).sum(axis=1)
    kc = _key_corr(total)
    best = int(np.argmax(kc))
    # WHY the relative key counts as agreement: our music lives in E-flat major and C minor at
    # once by design; a window that reads as C minor is not "lost".
    rel = (best + 9) % 12 + 12 if best < 12 else (best - 12 + 3) % 12
    order = np.argsort(kc)[::-1]
    runner = next(k for k in order[1:] if k != rel)
    win = int(3.0 / dt)
    agree, wins = 0, 0
    clar = []
    for i in range(0, c.shape[1] - win // 2, win // 2):
        seg = (c[:, i:i + win] * w[i:i + win]).sum(axis=1)
        if seg.sum() < 1e-6:
            continue
        kk = _key_corr(seg)
        wins += 1
        clar.append(kk.max())
        agree += int(np.argmax(kk) in (best, rel))
    # out-of-scale share: per-frame chroma normalised to sum 1, energy-weighted
    cn = c / (c.sum(axis=0, keepdims=True) + 1e-12)
    sc = scale_of(best)
    out_mask = np.ones(12, bool)
    out_mask[sc] = False
    oos = float(((cn[out_mask] * w).sum()) / (w.sum() + 1e-12))
    return {
        "key": key_name(best), "key_index": best,
        "key_clarity": round(float(kc[best]), 3),
        "key_margin": round(float(kc[best] - kc[runner]), 3),
        "key_window_clarity": round(float(np.mean(clar)) if clar else 0.0, 3),
        "key_steady": round(agree / wins, 3) if wins else 0.0,
        "out_of_key": round(oos, 3),
    }


# chord templates: name suffix -> intervals
CHORDS = {"": (0, 4, 7), "m": (0, 3, 7), "7": (0, 4, 7, 10), "maj7": (0, 4, 7, 11),
          "m7": (0, 3, 7, 10), "sus2": (0, 2, 7), "sus4": (0, 5, 7), "add9": (0, 2, 4, 7),
          "m9": (0, 2, 3, 7, 10), "maj9": (0, 2, 4, 7, 11)}


def _templates():
    names, mats = [], []
    for r in range(12):
        for q, iv in CHORDS.items():
            t = np.zeros(12)
            t[[(r + i) % 12 for i in iv]] = 1.0
            names.append(NOTE[r] + q)
            mats.append(t / np.linalg.norm(t))
    return names, np.array(mats)


def harmony(y, sr=SR, seg_s=0.5):
    """Chords heard every half second: the best-fitting template, how well it fits, how often
    the chord changes, and how smoothly one moment leads to the next."""
    c, rms, dt = chroma(y, sr)
    names, T = _templates()
    step = max(1, int(seg_s / dt))
    seq, fits, vecs = [], [], []
    for i in range(0, c.shape[1] - step + 1, step):
        v = (c[:, i:i + step] * rms[i:i + step]).sum(axis=1)
        if rms[i:i + step].mean() < 1e-4 * (rms.max() + 1e-12) or v.sum() < 1e-9:
            continue
        v = v / (np.linalg.norm(v) + 1e-12)
        s = T @ v
        j = int(np.argmax(s))
        seq.append((round(i * dt, 2), names[j]))
        fits.append(float(s[j]))
        vecs.append(v)
    if not seq:
        return {"chord_fit": 0.0, "chord_changes_per_10s": 0.0, "chords": [], "harmonic_smooth": 0.0}
    # merge runs
    runs = []
    for t, n in seq:
        if runs and runs[-1][1] == n:
            continue
        runs.append((t, n))
    dur = seq[-1][0] - seq[0][0] + seg_s
    V = np.array(vecs)
    smooth = float(np.mean(np.sum(V[1:] * V[:-1], axis=1))) if len(V) > 1 else 1.0
    # WHY flicker separately: a chord that changes for one half-second and back is what an
    # unsteady, "mushy" harmony looks like here, as opposed to a deliberate chord change.
    flick = sum(1 for a, b, cc in zip(seq, seq[1:], seq[2:]) if a[1] == cc[1] and b[1] != a[1])
    return {
        "chord_fit": round(float(np.mean(fits)), 3),
        "chord_fit_low": round(float(np.percentile(fits, 10)), 3),
        "chord_changes_per_10s": round((len(runs) - 1) / dur * 10, 2),
        "chord_flicker_per_10s": round(flick / dur * 10, 2),
        "harmonic_smooth": round(smooth, 3),
        "distinct_chords": len({n for _, n in seq}),
        "chords": runs[:40],
    }


# --- roughness (Plomp-Levelt / Sethares) -----------------------------------------------------

def _pl(f1, f2, a1, a2):
    """Sethares' fit of the Plomp-Levelt dissonance curve for two partials."""
    fmin, fmax = np.minimum(f1, f2), np.maximum(f1, f2)
    s = 0.24 / (0.0207 * fmin + 18.96)
    d = fmax - fmin
    return np.minimum(a1, a2) * (np.exp(-3.51 * s * d) - np.exp(-5.75 * s * d))


def _frame_rough(seg, sr, npk=24):
    win = np.hanning(len(seg))
    mag = np.abs(np.fft.rfft(seg * win))
    f = np.fft.rfftfreq(len(seg), 1 / sr)
    sel = (f > 40) & (f < 6000)
    mag, f = mag[sel], f[sel]
    pk, _ = signal.find_peaks(mag, prominence=mag.max() * 0.01 if mag.max() > 0 else None)
    if len(pk) < 2:
        return 0.0
    pk = pk[np.argsort(mag[pk])[-npk:]]
    # WHY level-normalised: we want "how rough is this sound", not "how loud"; a quiet clash
    # and a loud clash are the same clash to the ear once the level is set.
    a = mag[pk] / (np.sqrt(np.sum(mag[pk] ** 2)) + 1e-12)
    fr = f[pk]
    i, j = np.triu_indices(len(pk), 1)
    return float(np.sum(_pl(fr[i], fr[j], a[i], a[j])))


_TRIAD = None


def _triad_ref(sr):
    global _TRIAD
    if _TRIAD is None:
        n = int(0.186 * sr)
        t = np.arange(n) / sr
        hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)
        # WHY harmonics: real instruments have overtones that beat among themselves; a pure-sine
        # reference would make every real piece look many times rougher than a plain chord.
        tri = sum(np.sin(2 * np.pi * k * hz(m) * t) / k for m in (63, 67, 70) for k in range(1, 9))
        _TRIAD = _frame_rough(tri, sr) or 1e-6
    return _TRIAD


def roughness(y, sr=SR_HI, hop=0.1):
    """Roughness per 100 ms as a ratio to a plain E-flat major triad (1.0 = as smooth as that
    triad). Returns summary numbers and the worst moments (at least 1 s apart)."""
    n = int(0.186 * sr)            # 8192 samples at 44.1 kHz: resolves partials ~5 Hz apart
    h = int(hop * sr)
    ref = _triad_ref(sr)
    peak_rms = np.sqrt(np.mean(y ** 2)) + 1e-12
    vals = []
    for i in range(0, len(y) - n, h):
        seg = y[i:i + n]
        r = np.sqrt(np.mean(seg ** 2))
        # WHY skip quiet frames: reverb tails at -40 dB are not what the ear judges
        if r < peak_rms * 0.1:
            continue
        vals.append((_frame_rough(seg, sr) / ref, i / sr + n / sr / 2))
    if not vals:
        return {"rough_median": 0.0, "rough_p90": 0.0, "rough_worst": []}
    r = np.array([v for v, _ in vals])
    worst = []
    for v, t in sorted(vals, reverse=True):
        if all(abs(t - w[1]) >= 1.0 for w in worst):
            worst.append((round(float(v), 2), round(float(t), 1)))
        if len(worst) == 3:
            break
    curve = [(round(t, 1), round(float(v), 2)) for v, t in vals]
    return {"rough_median": round(float(np.median(r)), 2), "rough_p90": round(float(np.percentile(r, 90)), 2),
            "rough_share_over_2x": round(float(np.mean(r > 2.0)), 3),
            "rough_worst": worst, "rough_curve": curve}


# --- pulse ------------------------------------------------------------------------------------

def pulse(y, sr=SR):
    import librosa
    env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=512)
    dt = 512 / sr
    tempo, beats = librosa.beat.beat_track(onset_envelope=env, sr=sr, hop_length=512)
    tempo = float(np.atleast_1d(tempo)[0])
    bt = librosa.frames_to_time(beats, sr=sr, hop_length=512)
    ibi = np.diff(bt)
    reg = float(np.std(ibi) / np.mean(ibi)) if len(ibi) > 2 else 1.0
    e = env - env.mean()
    ac = np.correlate(e, e, "full")[len(e) - 1:]
    ac = ac / (ac[0] + 1e-12)
    lo, hi = int(0.25 / dt), min(len(ac) - 1, int(1.5 / dt))
    clarity = float(ac[lo:hi].max()) if hi > lo else 0.0
    on = librosa.onset.onset_detect(onset_envelope=env, sr=sr, hop_length=512, units="time")
    dur = len(y) / sr
    ioi = np.diff(on)
    # WHY onset-gap entropy: an even pulse has a few gap lengths; a scattered, "choppy" part has
    # many; entropy (bits) of gaps rounded to 50 ms says which.
    if len(ioi) > 3:
        hcount = np.bincount(np.clip((ioi / 0.05).round().astype(int), 0, 60))
        p = hcount[hcount > 0] / hcount.sum()
        ent = float(-(p * np.log2(p)).sum())
    else:
        ent = 0.0
    return {"tempo": round(tempo, 1), "pulse_clarity": round(clarity, 3),
            "beat_irregularity": round(reg, 3), "onsets_per_s": round(len(on) / dur, 2),
            "onset_gap_entropy": round(ent, 2), "beats": [round(float(b), 3) for b in bt]}


# --- spectrum and dynamics --------------------------------------------------------------------

BANDS = [("low", 20, 150), ("mud", 150, 500), ("mid", 500, 2000), ("presence", 2000, 6000), ("air", 6000, 16000)]


def spectrum(y, sr=SR_HI):
    f, t, Z = signal.stft(y, sr, nperseg=4096, noverlap=3072)
    P = np.abs(Z) ** 2
    tot = P[(f >= 20) & (f < 16000)].sum() + 1e-20
    out = {}
    for name, lo, hi in BANDS:
        sh = float(P[(f >= lo) & (f < hi)].sum() / tot)
        out["share_" + name] = round(sh, 3)
        # WHY also in dB: our felt piano is so dark that the 2-6 kHz share is under 0.1 %, which
        # rounds to zero as a share; as a level below the whole it still separates pieces.
        out["db_" + name] = round(10 * np.log10(sh + 1e-12), 1)
    spec = P.mean(axis=1)
    cen = float((f * spec).sum() / (spec.sum() + 1e-20))
    # tilt: slope of band level (dB) per octave, 100 Hz - 8 kHz
    edges = 100 * 2 ** np.arange(0, 7)
    lv = [10 * np.log10(spec[(f >= a) & (f < 2 * a)].sum() + 1e-20) for a in edges]
    slope = float(np.polyfit(np.arange(len(lv)), lv, 1)[0])
    flat = float(np.exp(np.mean(np.log(spec[(f > 100) & (f < 8000)] + 1e-20))) /
                 (np.mean(spec[(f > 100) & (f < 8000)]) + 1e-20))
    out.update({"centroid_hz": round(cen), "tilt_db_per_oct": round(slope, 2), "flatness": round(flat, 4)})
    return out


def dynamics(y, sr=SR_HI):
    import pyloudnorm as pyln
    meter = pyln.Meter(sr)
    integ = meter.integrated_loudness(y.astype(np.float64)) if len(y) > sr * 0.5 else -70.0
    st = []
    w, h = int(3 * sr), int(0.5 * sr)
    for i in range(0, max(1, len(y) - w), h):
        seg = y[i:i + w].astype(np.float64)
        if len(seg) < w:
            break
        try:
            v = meter.integrated_loudness(seg)
        except Exception:
            continue
        if np.isfinite(v) and v > -60:
            st.append(v)
    st = np.array(st)
    lra = float(np.percentile(st, 95) - np.percentile(st, 10)) if len(st) > 3 else 0.0
    # momentary 0.4 s level jumps: "the volume bounces"
    m, hh = int(0.4 * sr), int(0.1 * sr)
    lev = np.array([10 * np.log10(np.mean(y[i:i + m] ** 2) + 1e-12) for i in range(0, len(y) - m, hh)])
    lev = lev[lev > lev.max() - 30] if len(lev) else lev
    jump = float(np.percentile(np.abs(np.diff(lev)), 90)) if len(lev) > 3 else 0.0
    peak = float(np.max(np.abs(y)) + 1e-12)
    rms = float(np.sqrt(np.mean(y ** 2)) + 1e-12)
    return {"lufs": round(float(integ), 1) if np.isfinite(integ) else -70.0,
            "loudness_range": round(lra, 2), "level_jump_p90": round(jump, 2),
            "crest_db": round(20 * np.log10(peak / rms), 1)}


# --- repetition and consistency ---------------------------------------------------------------

def structure(y, sr=SR, beats=None):
    """Self-similarity of the music with itself: how much of it recurs (repetition), how alike
    every 2 s stretch is to the piece as a whole (consistency), and how many sudden changes of
    character it has (novelty peaks per 10 s, the "different song every 4-6 seconds" signal)."""
    import librosa
    hop = 512
    c, rms, dt = chroma(y, sr, hop)
    mf = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=13, hop_length=hop)[1:, :c.shape[1]]
    # half-second frames (beat tracking is unreliable on sparse music; a fixed grid is honest)
    step = max(1, int(0.25 / dt))
    def agg(M):
        return np.array([M[:, i:i + step].mean(axis=1) for i in range(0, M.shape[1] - step + 1, step)]).T
    C, F = agg(c), agg(mf)
    C = C / (np.linalg.norm(C, axis=0, keepdims=True) + 1e-12)
    F = (F - F.mean(axis=1, keepdims=True)) / (F.std(axis=1, keepdims=True) + 1e-9)
    F = F / (np.linalg.norm(F, axis=0, keepdims=True) + 1e-12)
    X = np.vstack([C, 0.7 * F])
    X = X / (np.linalg.norm(X, axis=0, keepdims=True) + 1e-12)
    S = X.T @ X
    n = S.shape[0]
    fr = 0.25
    if n < 12:
        return {"repetition": 0.0, "consistency": 0.0, "novelty_per_10s": 0.0}
    # repetition: share of frames whose best match at least 2 s away is very close (>0.9)
    lag0 = int(2.0 / fr)
    rep = []
    for i in range(n):
        mask = np.abs(np.arange(n) - i) >= lag0
        if mask.any():
            rep.append(S[i, mask].max())
    rep = np.array(rep)
    # consistency: chroma of each 2 s block against the whole piece's chroma
    blk = int(2.0 / fr)
    whole = C.mean(axis=1)
    whole /= np.linalg.norm(whole) + 1e-12
    cons = [float(whole @ (C[:, i:i + blk].mean(axis=1) / (np.linalg.norm(C[:, i:i + blk].mean(axis=1)) + 1e-12)))
            for i in range(0, n - blk + 1, blk)]
    # checkerboard novelty (Foote), 2 s kernel
    k = int(1.0 / fr)
    g = np.outer(np.r_[np.ones(k), -np.ones(k)], np.r_[np.ones(k), -np.ones(k)])
    nov = np.array([np.sum(S[i - k:i + k, i - k:i + k] * g) if k <= i < n - k else 0 for i in range(n)])
    nov = np.maximum(nov, 0)
    nov = nov / (nov.max() + 1e-12)
    pk, _ = signal.find_peaks(nov, height=0.5, distance=int(1.5 / fr))
    dur = n * fr
    return {"repetition": round(float(np.mean(rep > 0.9)), 3),
            "repetition_mean": round(float(np.mean(rep)), 3),
            "consistency": round(float(np.mean(cons)), 3),
            "consistency_low": round(float(np.min(cons)), 3) if cons else 0.0,
            "novelty_per_10s": round(len(pk) / dur * 10, 2)}
