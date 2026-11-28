"""ears_notes: notes heard in the RENDERED sound, and what they say about melody and clashes.

Part of `ears.py`. The note list a composer writes is not what the listener hears: reverb holds
notes over the next chord, a detuned synth adds pitches, an echo repeats a note under a new
harmony. So the audio is transcribed back into notes (Spotify's Basic Pitch, Apache-2.0, runs
locally on the CPU) and the analysis runs on THAT list. Transcription is imperfect (it can miss
quiet notes and add overtones as notes); the numbers are evidence, not a score.
"""
import numpy as np

from ears_dsp import scale_of

GRID = 0.02   # 20 ms frames


def transcribe(wav_path):
    """Notes as (start s, end s, midi pitch, amplitude 0-1). WHY Basic Pitch: it is polyphonic,
    instrument-agnostic (our pieces mix piano, pads and synth bass), small, and local."""
    from basic_pitch.inference import predict
    from basic_pitch import ICASSP_2022_MODEL_PATH
    import contextlib
    import sys
    # WHY redirect: Basic Pitch prints progress to stdout, which would corrupt `ears.sh --json`
    with contextlib.redirect_stdout(sys.stderr):
        _, _, events = predict(str(wav_path), ICASSP_2022_MODEL_PATH, onset_threshold=0.5,
                               frame_threshold=0.3, minimum_note_length=58)
    return sorted([(float(s), float(e), int(p), float(a)) for s, e, p, a, *_ in events])


def _roll(notes, dur):
    n = int(dur / GRID) + 2
    frames = [[] for _ in range(n)]
    for s, e, p, a in notes:
        for i in range(int(s / GRID), min(n, int(e / GRID) + 1)):
            frames[i].append((p, a))
    return frames


def analyse(notes, key_index, dur):
    if not notes:
        return {"notes_per_s": 0.0}
    frames = _roll(notes, dur)
    sounding = [f for f in frames if f]
    poly = float(np.mean([len(f) for f in sounding])) if sounding else 0.0
    # --- clashes heard: a semitone or minor ninth between two notes sounding together
    clash_t, clash_at = 0, []
    for i, f in enumerate(frames):
        ps = sorted({p for p, _ in f})
        bad = any((b - a) in (1, 13) for k, a in enumerate(ps) for b in ps[k + 1:])
        if bad:
            clash_t += 1
            clash_at.append(i * GRID)
    clash_share = clash_t / max(1, len(sounding))
    # worst clash stretches: 0.5 s windows with the most clash frames
    worst = []
    if clash_at:
        ca = np.array(clash_at)
        cand = sorted(((np.sum((ca >= t) & (ca < t + 1.0)), t) for t in np.arange(0, dur, 0.25)), reverse=True)
        for c, t in cand:
            if c == 0:
                break
            if all(abs(t - w) >= 1.0 for w in worst):
                worst.append(round(float(t), 2))
            if len(worst) == 3:
                break
    # --- out-of-key note time
    sc = set(scale_of(key_index).tolist())
    tot = sum(e - s for s, e, _, _ in notes)
    oos = sum(e - s for s, e, p, _ in notes if p % 12 not in sc) / (tot + 1e-9)
    # --- the top line (skyline) and whether it is a tune
    top, gap_ok, amp_ok = [], 0, 0
    amps = np.array([a for _, _, _, a in notes])
    amed = float(np.median(amps))
    for i, f in enumerate(frames):
        if not f:
            top.append(None)
            continue
        ps = sorted(f, key=lambda x: x[0])
        tp, ta = ps[-1]
        top.append(tp)
        second = ps[-2][0] if len(ps) > 1 else tp - 12
        # WHY both conditions: a tune the ear follows sits clearly above what is under it AND is
        # not quieter than the rest; one without the other is the "thrown in" or "buried" line.
        if tp - second >= 3:
            gap_ok += 1
            if ta >= amed:
                amp_ok += 1
    stands_out = amp_ok / max(1, len(sounding))
    # melody notes: runs of the same top pitch at least 0.1 s long
    mel = []
    run_p, run_n, run_s = None, 0, 0
    for i, p in enumerate(top + [None]):
        if p == run_p:
            run_n += 1
            continue
        if run_p is not None and run_n * GRID >= 0.1:
            mel.append((run_s * GRID, run_p))
        run_p, run_n, run_s = p, 1, i
    iv = np.diff([p for _, p in mel]) if len(mel) > 1 else np.array([])
    steps = float(np.mean(np.abs(iv) <= 2)) if len(iv) else 0.0
    leaps = float(np.mean(np.abs(iv) > 7)) if len(iv) else 0.0
    # motif repetition: share of top-line notes inside a 4-note interval shape heard twice or more
    rep_share = 0.0
    if len(iv) >= 6:
        grams = {}
        for k in range(len(iv) - 2):
            grams.setdefault(tuple(iv[k:k + 3]), []).append(k)
        covered = set()
        for g, ks in grams.items():
            if len(ks) >= 2 and any(x != 0 for x in g):
                for k in ks:
                    covered.update(range(k, k + 4))
        rep_share = len(covered) / len(mel)
    # pitch-class spread of the top line (bits): a tune centres on a few notes; noise does not
    pcs = np.bincount([p % 12 for _, p in mel], minlength=12) if mel else np.zeros(12)
    pp = pcs[pcs > 0] / max(1, pcs.sum())
    pc_ent = float(-(pp * np.log2(pp)).sum()) if len(pp) else 0.0
    brand = sum(1 for k in range(len(mel) - 2)
                if (mel[k][1] % 12, mel[k + 1][1] % 12, mel[k + 2][1] % 12) == (10, 7, 5))
    return {
        "notes_per_s": round(len(notes) / dur, 2),
        "polyphony": round(poly, 2),
        "clash_share": round(clash_share, 3),
        "clash_worst": worst,
        "out_of_key_notes": round(float(oos), 3),
        "tune_stands_out": round(stands_out, 3),
        "top_gap_share": round(gap_ok / max(1, len(sounding)), 3),
        "melody_notes": len(mel),
        "melody_steps": round(steps, 3),
        "melody_leaps": round(leaps, 3),
        "motif_repeat": round(rep_share, 3),
        "melody_pc_entropy": round(pc_ent, 2),
        "brand_cell_heard": brand,
    }
