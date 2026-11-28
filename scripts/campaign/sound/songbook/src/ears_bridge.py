"""ears_bridge: the ears readings inside a render's report (never a failure, never a gate).

WHY a bridge: the render runs in the toolkit's light Python; the ears need their own environment
(.ears-venv, built by ears.sh: PyTorch, librosa, the models). So the report hands the finished mix
to `ears.sh --json` as a separate program and shows the readings that have agreed with the owner
(ears/calibration.json) plus the round-11 "watch" readings. If the ears environment is not built,
or SONGBOOK_EARS=0, the report simply has no ears rows. About 20 s per render.

    readings(y, sr) -> {id: (value text, near)}   near=True marks a reading on the disliked side
    MEANING          -> one line per reading
"""
import json
import os
import subprocess
import tempfile
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
EARS = HERE.parent / "ears.sh"
VENV = HERE.parent / ".ears-venv" / "bin" / "python"

MEANING = {
    "ears-watch": "round-11 watch readings past today's liked clips (consistency, chord fit, smooth harmony, deep bass); unproven, see ears/calibration.md",
    "ears-enjoyment": "Audiobox content enjoyment (agreed with 10 of his 10 A-vs-B choices; higher = closer to what he liked)",
    "ears-chaotic": "CLAP closeness to 'chaotic, cluttered, no melody' (9 of 10 choices; lower = closer to what he liked)",
    "ears-pulse": "how strong and regular the pulse is, heard from the sound (9 of 10 choices; higher = closer)",
    "ears-novelty": "sudden changes of character per 10 s (rank agreement -0.55; lower = closer)",
}
SHORT = {"aes.aes_ce": "ears-enjoyment", "clap.clap_chaotic": "ears-chaotic", "pulse.pulse_clarity": "ears-pulse",
         "structure.novelty_per_10s": "ears-novelty"}


def readings(y, sr):
    if os.environ.get("SONGBOOK_EARS", "1") == "0" or not VENV.exists() or y is None:
        return {}
    x = np.asarray(y, dtype=np.float32)
    with tempfile.TemporaryDirectory() as td:
        wav = Path(td) / "mix.wav"
        from scipy.io import wavfile
        wavfile.write(str(wav), int(sr), x)
        try:
            out = subprocess.run([str(EARS), "--json", str(wav)], capture_output=True, text=True, timeout=600)
            r = json.loads(out.stdout)[0]
        except Exception:
            return {}
    R = {}
    w = r.get("watch") or []
    if w:
        bad = [x["measure"].split(".")[1] for x in w if x["flag"]]
        R["ears-watch"] = (f"{len(bad)} of {len(w)}" + (f" ({', '.join(bad)})" if bad else ""), bool(bad))
    calib = HERE.parent / "ears" / "calibration.json"
    tracks = json.loads(calib.read_text()).get("tracks", []) if calib.exists() else []
    for t in tracks:
        k = t["measure"]
        if k not in SHORT:
            continue
        g, n = k.split(".")
        v = (r.get(g) or {}).get(n)
        if not isinstance(v, (int, float)):
            continue
        lo, hi = t["liked_range"]
        far = v < lo if t["dir"] > 0 else v > hi
        R[SHORT[k]] = (f"{v:.3g} (liked {lo:.3g}-{hi:.3g})", bool(far))
    return R
