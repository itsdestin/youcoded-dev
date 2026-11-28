"""ears_models: learned listeners and voice separation, all run locally on the CPU.

Part of `ears.py`. Models download once into ~/.cache/youcoded-ears (outside git) and never
receive our audio over the network: every model runs here.

- Demucs (htdemucs, MIT): splits a narrated clip into her voice and the music, so the music is
  measured without her, and her pitch can be measured without the music.
- CLAP (LAION larger_clap_music_and_speech, Apache-2.0 code / CC-BY-4.0 weights): an audio-text model;
  says how close a clip sits to phrases ("soothing piano", "discordant, clashing") and gives an
  embedding we compare against the clips he liked and disliked.
- Audiobox Aesthetics (Meta, CC-BY-4.0): a learned predictor of production quality, content
  enjoyment, content usefulness and production complexity (1-10 scales).
"""
import os
import subprocess
import sys
from pathlib import Path

import numpy as np

CACHE = Path(os.environ.get("EARS_CACHE", Path.home() / ".cache" / "youcoded-ears"))
# WHY set these before any model import: every library looks here for its downloads, so the
# weights land in one cache outside the repository and outside the system-wide caches.
os.environ.setdefault("HF_HOME", str(CACHE / "hf"))
os.environ.setdefault("TORCH_HOME", str(CACHE / "torch"))
os.environ.setdefault("XDG_CACHE_HOME", str(CACHE / "xdg"))


def separate(wav44, outdir):
    """Two stems with Demucs: returns (vocals.wav, no_vocals.wav)."""
    outdir = Path(outdir)
    stem = Path(wav44).stem
    v = outdir / "htdemucs" / stem / "vocals.wav"
    m = outdir / "htdemucs" / stem / "no_vocals.wav"
    if not (v.exists() and m.exists()):
        subprocess.run([sys.executable, "-m", "demucs", "--two-stems=vocals", "-n", "htdemucs",
                        "-d", "cpu", "-o", str(outdir), str(wav44)], check=True,
                       capture_output=True)
    return v, m


def voice_profile(vocals, mix, sr):
    """Is there a voice, and where does it sit in pitch. WHY pYIN on the separated voice: on the
    full mix the piano dominates any pitch tracker."""
    import librosa
    rv = np.sqrt(np.mean(vocals ** 2)) + 1e-12
    rm = np.sqrt(np.mean(mix ** 2)) + 1e-12
    share_db = 20 * np.log10(rv / rm)
    # WHY stop here when the voice stem is near-silent: pitch tracking is the slow step, and a
    # stem 25 dB under the mix is only separation leakage from the piano, not a narrator.
    if share_db < -25:
        return {"voice_share_db": round(float(share_db), 1), "voiced_share": 0.0}
    y = librosa.resample(vocals, orig_sr=sr, target_sr=16000)
    f0, vflag, vprob = librosa.pyin(y, fmin=70, fmax=500, sr=16000, frame_length=1024)
    # loud enough frames only
    rms = librosa.feature.rms(y=y, frame_length=1024, hop_length=256)[0][:len(f0)]
    loud = rms > rms.max() * 0.1
    ok = vflag[:len(loud)] & loud
    voiced = float(np.mean(ok)) if len(ok) else 0.0
    out = {"voice_share_db": round(float(share_db), 1), "voiced_share": round(voiced, 3)}
    if ok.sum() > 20:
        midi = librosa.hz_to_midi(f0[:len(ok)][ok])
        med = float(np.median(midi))
        out["voice_median_midi"] = round(med, 1)
        out["voice_median_note"] = librosa.midi_to_note(med, unicode=False)
        out["voice_range_semitones"] = round(float(np.percentile(midi, 90) - np.percentile(midi, 10)), 1)
        pc = np.bincount(np.round(midi).astype(int) % 12, minlength=12).astype(float)
        out["voice_pc_hist"] = (pc / pc.sum()).round(3).tolist()
        # how far her pitches sit from the nearest equal-tempered note (speech is not tuned; this
        # is near 25 cents for anyone and is shown only so nobody over-reads the key fit)
        out["voice_detune_cents"] = round(float(np.mean(np.abs(midi - np.round(midi))) * 100), 1)
    return out


# --- CLAP ---------------------------------------------------------------------------------------

_CLAP = None
# WHY music_and_speech, not larger_clap_music: the music-only checkpoint on the Hub loads without
# error but returns near-zero similarity for every input (tested 2026-11-28: piano vs "solo piano
# music" -0.007); this sibling returns sensible values (0.39 for the same pair).
CLAP_ID = "laion/larger_clap_music_and_speech"
PROMPTS_GOOD = ["a soothing, gentle, well-composed piano piece",
                "a harmonious melody over clear, warm chords",
                "calm, hopeful background music with a memorable tune"]
PROMPTS_BAD = ["discordant, clashing notes, out of tune",
               "chaotic, cluttered, busy music with no melody",
               "harsh, muddy, low quality audio"]


def _vec(out):
    """WHY: newer transformers return an output object from get_*_features instead of a tensor;
    the projected embedding is its pooler_output. Accept both."""
    return out if hasattr(out, "norm") else out.pooler_output


def _clap():
    global _CLAP
    if _CLAP is None:
        import torch
        from transformers import ClapModel, ClapProcessor
        torch.set_num_threads(max(1, (os.cpu_count() or 4) // 2))
        m = ClapModel.from_pretrained(CLAP_ID).eval()
        p = ClapProcessor.from_pretrained(CLAP_ID)
        with torch.no_grad():
            t = p(text=PROMPTS_GOOD + PROMPTS_BAD, return_tensors="pt", padding=True)
            te = _vec(m.get_text_features(**t))
            te = te / te.norm(dim=-1, keepdim=True)
        _CLAP = (m, p, te.numpy())
    return _CLAP


def clap(y48):
    """CLAP audio embedding (mean of 10 s windows, 5 s apart) and the phrase scores."""
    import torch
    m, p, te = _clap()
    sr = 48000
    win, hop = 10 * sr, 5 * sr
    chunks = [y48[i:i + win] for i in range(0, max(1, len(y48) - win + hop), hop)] or [y48]
    chunks = [c for c in chunks if len(c) > sr * 2] or [y48]
    with torch.no_grad():
        a = p(audios=chunks, sampling_rate=sr, return_tensors="pt") if "audios" in p.__call__.__code__.co_varnames \
            else p(audio=chunks, sampling_rate=sr, return_tensors="pt")
        e = _vec(m.get_audio_features(**a))
        e = e / e.norm(dim=-1, keepdim=True)
    emb = e.mean(dim=0)
    emb = (emb / emb.norm()).numpy()
    sims = te @ emb
    g, b = sims[:len(PROMPTS_GOOD)], sims[len(PROMPTS_GOOD):]
    return emb, {"clap_good_minus_bad": round(float(g.mean() - b.mean()), 4),
                 "clap_soothing": round(float(sims[0]), 4),
                 "clap_discordant": round(float(sims[len(PROMPTS_GOOD)]), 4),
                 "clap_chaotic": round(float(sims[len(PROMPTS_GOOD) + 1]), 4)}


# --- Audiobox Aesthetics ------------------------------------------------------------------------

_AES = None


def aesthetics(y, sr):
    """WHY a tensor rather than a path: the package's file loader needs TorchCodec, an extra
    native dependency; it also accepts audio already in memory, which we have."""
    global _AES
    import torch
    if _AES is None:
        from audiobox_aesthetics.infer import initialize_predictor
        _AES = initialize_predictor()
    r = _AES.forward([{"path": torch.from_numpy(np.asarray(y, dtype=np.float32))[None, :], "sample_rate": sr}])[0]
    return {"aes_" + k.lower(): round(float(v), 2) for k, v in r.items()}
