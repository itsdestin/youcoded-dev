#!/usr/bin/env python3
"""ears: a listening report on the RENDERED sound of one or more clips.

    ears.sh <audio-or-video> [...more]        # a report per file and a comparison table
    ears.sh --calibrate                       # run every clip the owner judged (ears/labels.json)
                                              #   and say which measures agree with his ear
    ears.sh --json <file>                     # the raw numbers

What it measures (each explained in plain words in the report): key and how clearly it is
stated; chords heard and how steady they are; roughness (sensory dissonance) over time with the
worst moments; notes transcribed from the sound, clashes heard between them, and whether there is
a tune; repetition and consistency; pulse; tone balance; loudness movement; two learned
listeners (CLAP, Audiobox Aesthetics); and closeness to the clips he liked and disliked. A
narrated clip is split into voice and music first; the music is measured alone and her pitch is
set against the music's key.

These are measurements and models, not hearing. They are evidence to read next to his verdicts;
`ears/calibration.md` says which of them have actually agreed with him so far, and how often.
"""
import hashlib
import json
import sys
import tempfile
import warnings
from pathlib import Path

import numpy as np

warnings.filterwarnings("ignore")
HERE = Path(__file__).resolve().parent
SONGBOOK = HERE.parent
sys.path.insert(0, str(HERE))

import ears_models as M  # noqa: E402  (sets the model cache folders before anything imports torch)
import ears_dsp as D  # noqa: E402
import ears_notes as N  # noqa: E402

VERSION = "ears-1"
LABELS = SONGBOOK / "ears" / "labels.json"
CALIB = SONGBOOK / "ears" / "calibration.json"
RESULTS = M.CACHE / "results"
WORK = M.CACHE / "work"


def _hash(path):
    h = hashlib.sha1()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()[:16]


def _write_wav(path, y, sr):
    import soundfile as sf
    sf.write(str(path), y, sr, subtype="FLOAT")


def analyse(path, use_models=True):
    """All measurements for one file, cached by file content and analyser version."""
    path = Path(path).expanduser()
    key = _hash(path)
    RESULTS.mkdir(parents=True, exist_ok=True)
    cache = RESULTS / f"{key}-{VERSION}.json"
    if cache.exists():
        r = json.loads(cache.read_text())
        if use_models <= bool(r.get("_models")):
            # WHY: identical audio under another name (a re-delivered sketch) shares the cache;
            # the report must still name the file it was asked about
            r["file"] = str(path)
            return r
    work = WORK / key
    work.mkdir(parents=True, exist_ok=True)
    y44 = D.decode(path, D.SR_HI)
    mix_wav = work / "mix.wav"
    _write_wav(mix_wav, y44, D.SR_HI)
    dur = len(y44) / D.SR_HI
    r = {"file": str(path), "hash": key, "seconds": round(dur, 2), "_models": bool(use_models)}

    # 1. voice or no voice. WHY always separate: we cannot know in advance whether a clip has her
    # in it, and a voice left in would make every music measure describe her instead.
    music44, narrated = y44, False
    try:
        import soundfile as sf
        vpath, mpath = M.separate(mix_wav, work / "sep")
        voc, _ = sf.read(str(vpath), dtype="float32")
        mus, _ = sf.read(str(mpath), dtype="float32")
        voc, mus = voc.mean(axis=1) if voc.ndim > 1 else voc, mus.mean(axis=1) if mus.ndim > 1 else mus
        vp = M.voice_profile(voc, y44[:len(voc)], D.SR_HI)
        # WHY these thresholds: on our clips, music-only files leave a vocal stem 20-30 dB under
        # the mix with little steady pitch; her narration sits within ~10 dB and is voiced most of
        # the time (checked on the labelled set, see calibration.md).
        narrated = vp["voice_share_db"] > -14 and vp["voiced_share"] > 0.25
        r["voice"] = vp
        if narrated:
            music44 = mus
    except Exception as e:                     # separation is optional; say so
        r["voice"] = {"error": f"separation unavailable: {type(e).__name__}: {e}"[:300]}
    r["narrated"] = bool(narrated)
    music_wav = work / ("music.wav" if narrated else "mix.wav")
    if narrated:
        _write_wav(music_wav, music44, D.SR_HI)

    import librosa
    y22 = librosa.resample(music44, orig_sr=D.SR_HI, target_sr=D.SR)
    r["tonal"] = D.tonal(y22)
    r["harmony"] = D.harmony(y22)
    r["pulse"] = D.pulse(y22)
    r["structure"] = D.structure(y22)
    r["rough"] = D.roughness(music44)
    r["spectrum"] = D.spectrum(music44)
    r["dynamics"] = D.dynamics(music44)
    try:
        notes = N.transcribe(music_wav)
        r["notes"] = N.analyse(notes, r["tonal"]["key_index"], dur)
        r["notes"]["first_notes"] = [(round(s, 2), p) for s, _, p, _ in notes[:12]]
    except Exception as e:
        r["notes"] = {"error": f"transcription unavailable: {type(e).__name__}: {e}"[:300]}

    if narrated and "voice_pc_hist" in r.get("voice", {}):
        k = r["tonal"]["key_index"]
        prof = np.roll(D.KK_MAJ if k < 12 else D.KK_MIN, k % 12)
        r["voice"]["voice_key_fit"] = round(float(np.corrcoef(r["voice"]["voice_pc_hist"], prof)[0, 1]), 3)
        med = r["voice"]["voice_median_midi"]
        r["voice"]["voice_centre_in_scale"] = bool(int(round(med)) % 12 in set(D.scale_of(k).tolist()))
        r["voice"]["voice_centre_from_tonic"] = int(round(med - (k % 12))) % 12

    if use_models:
        try:
            y48 = librosa.resample(music44, orig_sr=D.SR_HI, target_sr=48000)
            emb, sc = M.clap(y48)
            np.save(work / "clap.npy", emb)
            r["clap"] = sc
        except Exception as e:
            r["clap"] = {"error": f"CLAP unavailable: {type(e).__name__}: {e}"[:300]}
        try:
            r["aes"] = M.aesthetics(music44, D.SR_HI)
        except Exception as e:
            r["aes"] = {"error": f"Audiobox Aesthetics unavailable: {type(e).__name__}: {e}"[:300]}
    cache.write_text(json.dumps(r))
    return r


# --- flat numbers, references, words ----------------------------------------------------------

# measure -> (group, plain meaning, which way is "more of it")
MEASURES = {
    "tonal.key_clarity": ("key", "how clearly the music states one key (0-1)"),
    "tonal.key_steady": ("key", "share of 3 s windows that agree on that key"),
    "tonal.out_of_key": ("key", "share of sound on notes outside the key's scale"),
    "harmony.chord_fit": ("chords", "how cleanly each half-second matches one chord (0-1)"),
    "harmony.chord_fit_low": ("chords", "the least chord-like tenth of the clip"),
    "harmony.chord_changes_per_10s": ("chords", "chord changes heard per 10 s"),
    "harmony.chord_flicker_per_10s": ("chords", "a chord that changes for half a second and back, per 10 s"),
    "harmony.harmonic_smooth": ("chords", "how alike each half-second's harmony is to the next (0-1)"),
    "rough.rough_median": ("roughness", "typical roughness, x a plain E-flat major chord"),
    "rough.rough_p90": ("roughness", "roughness of the roughest tenth"),
    "rough.rough_share_over_2x": ("roughness", "share of time over twice as rough as a plain chord"),
    "notes.clash_share": ("notes heard", "share of sounding time with a semitone or minor-ninth clash"),
    "notes.out_of_key_notes": ("notes heard", "share of heard note time outside the key"),
    "notes.notes_per_s": ("notes heard", "notes heard per second"),
    "notes.polyphony": ("notes heard", "notes sounding at once, on average"),
    "notes.tune_stands_out": ("tune", "share of time a top line stands clear above the rest and is not quieter"),
    "notes.top_gap_share": ("tune", "share of time the top note is 3+ semitones above the next"),
    "notes.melody_steps": ("tune", "share of top-line moves that are steps (2 semitones or less)"),
    "notes.melody_leaps": ("tune", "share of top-line moves that leap more than a fifth"),
    "notes.motif_repeat": ("tune", "share of the top line inside a 4-note shape heard twice or more"),
    "notes.melody_pc_entropy": ("tune", "how scattered the top line's notes are (bits; lower = centred)"),
    "structure.repetition": ("repetition", "share of moments that recur almost exactly 2 s+ later"),
    "structure.consistency": ("repetition", "how alike every 2 s is to the whole piece (0-1)"),
    "structure.novelty_per_10s": ("repetition", "sudden changes of character per 10 s"),
    "pulse.pulse_clarity": ("pulse", "how strong and regular the pulse is (0-1)"),
    "pulse.beat_irregularity": ("pulse", "spread of the gaps between beats (0 = even)"),
    "pulse.onsets_per_s": ("pulse", "attacks heard per second"),
    "pulse.onset_gap_entropy": ("pulse", "how many different gap lengths between attacks (bits)"),
    "spectrum.share_low": ("tone", "share of energy under 150 Hz (deep bass)"),
    "spectrum.share_mud": ("tone", "share of energy 150-500 Hz (where mud lives)"),
    "spectrum.share_mid": ("tone", "share of energy 500 Hz-2 kHz"),
    "spectrum.db_presence": ("tone", "level of the 2-6 kHz band below the whole (dB; where harshness lives)"),
    "spectrum.db_air": ("tone", "level above 6 kHz below the whole (dB; sparkle or hiss)"),
    "spectrum.centroid_hz": ("tone", "brightness: the sound's centre of gravity in Hz"),
    "spectrum.tilt_db_per_oct": ("tone", "how fast the sound darkens per octave up (dB)"),
    "spectrum.flatness": ("tone", "noisiness of the spectrum (0 = pure tones)"),
    "dynamics.loudness_range": ("loudness", "how much the loudness moves (LU, 3 s windows)"),
    "dynamics.level_jump_p90": ("loudness", "sudden level jumps between 0.4 s moments (dB)"),
    "dynamics.crest_db": ("loudness", "peak over average level (dB; low = squashed)"),
    "clap.clap_good_minus_bad": ("learned", "CLAP: closer to 'soothing, harmonious' than to 'discordant, chaotic'"),
    "clap.clap_discordant": ("learned", "CLAP: closeness to 'discordant, clashing notes'"),
    "clap.clap_chaotic": ("learned", "CLAP: closeness to 'chaotic, cluttered, no melody'"),
    "aes.aes_pq": ("learned", "Audiobox: production quality (1-10)"),
    "aes.aes_ce": ("learned", "Audiobox: content enjoyment (1-10)"),
    "aes.aes_cu": ("learned", "Audiobox: content usefulness (1-10)"),
    "aes.aes_pc": ("learned", "Audiobox: production complexity (1-10)"),
    "ref.liked_margin": ("references", "closer to the clips he liked than to those he disliked (CLAP)"),
}


def flat(r):
    out = {}
    for k in MEASURES:
        g, n = k.split(".")
        v = r.get(g, {}).get(n) if isinstance(r.get(g), dict) else None
        if isinstance(v, (int, float)) and not isinstance(v, bool):
            out[k] = float(v)
    return out


def load_labels():
    d = json.loads(LABELS.read_text())
    root = Path(d["root"]).expanduser()
    for c in d["clips"]:
        c["abspath"] = str(root / c["path"])
    for c in d["narrated"]["clips"]:
        c["abspath"] = str(root / c["path"])
    return d


def _emb(r):
    p = WORK / r["hash"] / "clap.npy"
    return np.load(p) if p.exists() else None


def references(r, labels, results_by_id, exclude=()):
    """Closeness (CLAP) to every liked (2) and disliked (0) clip, skipping `exclude` ids and the
    file itself. WHY top-3 means rather than the single nearest: one odd reference clip should
    not decide the verdict."""
    e = _emb(r)
    if e is None:
        return {}
    liked, disliked = [], []
    for c in labels["clips"]:
        rr = results_by_id.get(c["id"])
        if rr is None or c["id"] in exclude or rr["hash"] == r["hash"] or c["kind"] == "dup":
            continue
        ee = _emb(rr)
        if ee is None:
            continue
        s = float(e @ ee)
        (liked if c["label"] == 2 else disliked if c["label"] == 0 else []).append((s, c["id"]))
    if not liked or not disliked:
        return {}
    liked.sort(reverse=True)
    disliked.sort(reverse=True)
    m = np.mean([s for s, _ in liked[:3]]) - np.mean([s for s, _ in disliked[:3]])
    return {"liked_margin": round(float(m), 4), "nearest_liked": liked[:2], "nearest_disliked": disliked[:2],
            "farthest_liked": liked[-1]}


# WATCH: readings that set round 11's worst clips (mim B and C) far apart from the liked clips of
# the same toolkit, found AFTER he had heard them (so a hypothesis, not a proven ear): the piece
# keeps one character (consistency), every moment sounds like a chord (chord fit, its worst tenth),
# one moment leads smoothly to the next, and the deep bass does not carry the music. Each entry:
# measure -> which way is better (+1 higher, -1 lower). Round 12 is their first real test.
WATCH = {"structure.consistency": 1, "harmony.chord_fit": 1, "harmony.chord_fit_low": 1,
         "harmony.harmonic_smooth": 1, "spectrum.share_low": -1}


def watch(r, labels, by_id):
    """Each WATCH reading against the range of today's liked clips. Flags a reading past that range
    on the worse side by more than a quarter of the range's own width (or 0.02, if wider)."""
    f = flat(r)
    ids = labels.get("current_liked", {}).get("ids", [])
    out = []
    for k, d in WATCH.items():
        vals = [flat(by_id[i])[k] for i in ids if i in by_id and k in flat(by_id[i])
                and by_id[i]["hash"] != r["hash"]]
        if not vals or k not in f:
            continue
        lo, hi = min(vals), max(vals)
        slack = max(0.25 * (hi - lo), 0.02)
        worse = (f[k] < lo - slack) if d > 0 else (f[k] > hi + slack)
        out.append(dict(measure=k, value=f[k], lo=lo, hi=hi, flag=bool(worse)))
    return out


def _calib():
    return json.loads(CALIB.read_text()) if CALIB.exists() else {}


def _fmt(v):
    if v is None:
        return "-"
    if abs(v) >= 100:
        return f"{v:.0f}"
    if abs(v) >= 10:
        return f"{v:.1f}"
    return f"{v:.3g}" if abs(v) < 1 else f"{v:.2f}"


def report(r):
    """Plain-language report for one file, each reading set against where his liked clips sit."""
    cal = _calib()
    f = flat(r)
    L = []
    name = Path(r["file"]).name
    L.append(f"## {name}  ({r['seconds']} s{', narrated: music measured on its own' if r.get('narrated') else ''})")
    t, h, ro, nt = r["tonal"], r["harmony"], r["rough"], r.get("notes", {})
    L.append(f"- Key: {t['key']} (clarity {t['key_clarity']}, {int(t['key_steady'] * 100)} % of the clip agrees); "
             f"{int(t['out_of_key'] * 100)} % of the sound is on notes outside that key's scale.")
    ch = " ".join(f"{c}@{s}" for s, c in h.get("chords", [])[:14])
    L.append(f"- Chords heard: {ch}{' ...' if len(h.get('chords', [])) > 14 else ''}")
    L.append(f"  fit {h['chord_fit']}, {h['chord_changes_per_10s']} changes and {h.get('chord_flicker_per_10s', 0)} "
             f"half-second flickers per 10 s; smoothness {h['harmonic_smooth']}.")
    worst = ", ".join(f"{t_}s (x{v})" for v, t_ in ro.get("rough_worst", []))
    L.append(f"- Roughness: typically {ro['rough_median']}x a plain chord, roughest tenth {ro['rough_p90']}x; "
             f"worst at {worst or '-'}.")
    if "error" in nt:
        L.append(f"- Notes heard: {nt['error']}")
    else:
        cw = ", ".join(f"{x}s" for x in nt.get("clash_worst", []))
        L.append(f"- Notes heard (transcribed from the sound): {nt['notes_per_s']}/s, {nt['polyphony']} at once; "
                 f"a semitone/minor-ninth clash sounding {int(nt['clash_share'] * 100)} % of the time"
                 f"{' (most around ' + cw + ')' if cw else ''}; {int(nt['out_of_key_notes'] * 100)} % of note time off the key.")
        L.append(f"- Tune: a top line stands clear {int(nt['tune_stands_out'] * 100)} % of the time; its moves are "
                 f"{int(nt['melody_steps'] * 100)} % steps, {int(nt['melody_leaps'] * 100)} % big leaps; "
                 f"{int(nt['motif_repeat'] * 100)} % of it repeats a shape; the you-co-ded cell heard {nt['brand_cell_heard']}x.")
    s, p, sp, dy = r["structure"], r["pulse"], r["spectrum"], r["dynamics"]
    L.append(f"- Repetition: {int(s['repetition'] * 100)} % recurs; consistency {s['consistency']}; "
             f"{s['novelty_per_10s']} sudden changes per 10 s.")
    L.append(f"- Pulse: about {p['tempo']} bpm, clarity {p['pulse_clarity']}, {p['onsets_per_s']} attacks/s.")
    L.append(f"- Tone: bass {int(sp['share_low'] * 100)} %, mud band {int(sp['share_mud'] * 100)} %, "
             f"middle {int(sp['share_mid'] * 100)} %, harsh band {sp["db_presence"]} dB under the whole; centre {sp['centroid_hz']} Hz.")
    L.append(f"- Loudness: {dy['lufs']} LUFS, moves {dy['loudness_range']} LU, peak-to-average {dy['crest_db']} dB.")
    if "clap" in r and "error" not in r["clap"]:
        L.append(f"- CLAP: soothing-minus-discordant {r['clap']['clap_good_minus_bad']:+.3f}.")
    if "aes" in r and "error" not in r["aes"]:
        a = r["aes"]
        L.append(f"- Audiobox: quality {a.get('aes_pq')}, enjoyment {a.get('aes_ce')}, usefulness {a.get('aes_cu')}, "
                 f"complexity {a.get('aes_pc')}.")
    ref = r.get("ref") or {}
    if ref:
        L.append(f"- Closest liked clips: {', '.join(f'{i} ({s:.2f})' for s, i in ref['nearest_liked'])}; closest disliked: "
                 f"{', '.join(f'{i} ({s:.2f})' for s, i in ref['nearest_disliked'])}; margin {ref['liked_margin']:+.3f}.")
    v = r.get("voice", {})
    if r.get("narrated") and "voice_median_note" in v:
        L.append(f"- Her voice: centre {v['voice_median_note']} (spread {v['voice_range_semitones']} semitones); "
                 f"fit of her pitches to the music's key {v.get('voice_key_fit')}; centre "
                 f"{'inside' if v.get('voice_centre_in_scale') else 'OUTSIDE'} the key's scale "
                 f"({v.get('voice_centre_from_tonic')} semitones above the key note).")
    if r.get("watch"):
        n = sum(w["flag"] for w in r["watch"])
        L.append(f"- Watch (against today's liked clips; picked after round 11, unproven): {n} of {len(r['watch'])} flagged")
        for w in r["watch"]:
            L.append(f"    {MEASURES[w['measure']][1]}: {_fmt(w['value'])} (liked {_fmt(w['lo'])}-{_fmt(w['hi'])})"
                     f"{'  <-- FLAG' if w['flag'] else ''}")
    # where the readings that track his ear sit against the liked set
    tr = cal.get("tracks", [])
    if tr:
        L.append("- Against the clips he liked (only measures that have agreed with him; see calibration.md):")
        for m in tr:
            k = m["measure"]
            if k not in f:
                continue
            lo, hi = m["liked_range"]
            mark = "" if lo <= f[k] <= hi else ("  <-- outside, on the disliked side" if
                                                 (f[k] < lo) == (m["dir"] > 0) else "  <-- outside")
            L.append(f"    {m['plain']}: {_fmt(f[k])} (liked {_fmt(lo)}-{_fmt(hi)}){mark}")
    return "\n".join(L)


def table(results):
    cal = _calib()
    keys = [m["measure"] for m in cal.get("tracks", [])] or [
        "tonal.key_clarity", "harmony.chord_fit", "rough.rough_p90", "notes.clash_share",
        "notes.tune_stands_out", "structure.consistency", "spectrum.share_mud", "dynamics.loudness_range",
        "clap.clap_good_minus_bad", "ref.liked_margin"]
    short = lambda k: k.split(".")[1][:14]
    names = [Path(r["file"]).stem[:16] for r in results]
    w = max(16, max(len(n) for n in names) + 1)
    out = ["| measure | " + " | ".join(names) + " |", "|---" * (len(names) + 1) + "|"]
    for k in keys:
        out.append(f"| {short(k)} | " + " | ".join(_fmt(flat(r).get(k)) for r in results) + " |")
    return "\n".join(out)


def _results_for_labels(labels, use_models=True):
    by_id = {}
    for c in labels["clips"] + labels["narrated"]["clips"]:
        print(f"  listening: {c['id']}", file=sys.stderr, flush=True)
        by_id[c["id"]] = analyse(c["abspath"], use_models)
    return by_id


def _safe_analyse(f):
    try:
        import torch
        torch.set_num_threads(6)
        analyse(f)
        return True
    except Exception as e:
        print(f"  failed: {f}: {e}", file=sys.stderr, flush=True)
        return False


def main(argv):
    if not argv or argv[0] in ("-h", "--help"):
        print(__doc__)
        return 0
    if argv[0] == "--prewarm":
        # WHY: the first calibration listens to ~45 clips; doing them four at a time takes minutes
        # instead of a quarter hour. Results are cached, so later runs are instant.
        from concurrent.futures import ProcessPoolExecutor
        labels = load_labels()
        files = [c["abspath"] for c in labels["clips"] + labels["narrated"]["clips"]] + argv[1:]
        with ProcessPoolExecutor(4) as ex:
            for f, _ in zip(files, ex.map(_safe_analyse, files)):
                print(f"  listened: {Path(f).name}", file=sys.stderr, flush=True)
        return 0
    if argv[0] == "--calibrate":
        import ears_calibrate
        return ears_calibrate.run(argv[1:])
    as_json = argv[0] == "--json"
    files = argv[1:] if as_json else argv
    labels = load_labels() if LABELS.exists() else None
    by_id = {}
    if labels:
        # WHY analyse the reference set too: the closeness-to-liked reading needs their CLAP
        # embeddings; all are cached after the first run, so this is quick afterwards.
        try:
            by_id = {c["id"]: analyse(c["abspath"]) for c in labels["clips"] if Path(c["abspath"]).exists()}
        except Exception as e:
            print(f"(reference set unavailable: {e})", file=sys.stderr)
    results = []
    for f in files:
        r = analyse(f)
        if labels and by_id:
            r["ref"] = references(r, labels, by_id)
            r["watch"] = watch(r, labels, by_id)
        results.append(r)
    if as_json:
        print(json.dumps(results, indent=1))
        return 0
    print("# Ears report\n\nMeasurements and models, not hearing: read them next to his verdicts.\n")
    for r in results:
        print(report(r) + "\n")
    if len(results) > 1:
        print("## Side by side\n")
        print(table(results))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
