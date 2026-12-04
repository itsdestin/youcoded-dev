# Own everything (take3), round 15: the delivered soundtrack, made from the songbook's render of the score
# (scripts/campaign/sound/songbook/src/film_r15_own.py) without changing a note.
#
# Input (render.sh r15-own, from the songbook):  out/films/r15-own.wav   (the music alone: version a, no pencil,
#                                                                          his round-14 pick)
# Output: public/audio/own-r15.wav, which take3.tsx plays.
#
# Only two things change, none of them musical:
#  1. WHY 0.15 s later (exactly 7200 samples at 48 kHz): Destin's alignment pick "c" (the music about 0.15 s after
#     the picture). The score was rendered 0.15 s shorter than the film for exactly this, so its own ending and
#     fade finish on the film's last frame; nothing is cut off.
#  2. WHY -16.0 LUFS (or just under, see `gain`): every delivered film plays at one loudness.
# (Round 14's version made two files, a: the music alone and b: with a soft pencil; he picked a, so round 15 makes
#  one. The round-14 files stay in public/audio for the record; nothing plays them.)
# Run from the film folder with the songbook's Python:  ../sound/felt-and-pulse/.venv/bin/python -I src/round2/take3-audio.py
import numpy as np
import pyloudnorm as pyln
import soundfile as sf
from scipy.signal import resample_poly

SRC = '../sound/songbook/out/films/r15-own.wav'
OUT = 'public/audio/own-r15.wav'
# WHY 341 frames (round 15): the name now lands on beat 15 (9.375 s, was 10.625) and keeps its 2.0 s hold
LAG_S, TARGET, FILM_S = 0.15, -16.0, 341 / 30

x, sr = sf.read(SRC, always_2d=True)
lag = int(round(LAG_S * sr))
n = int(round(FILM_S * sr))
y = np.concatenate([np.zeros((lag, x.shape[1])), x])
y = np.concatenate([y, np.zeros((max(0, n - len(y)), x.shape[1]))])[:n]
meter = pyln.Meter(sr)
before = meter.integrated_loudness(y)
# WHY capped: the score's loudest moment (the logo chord) puts its true peak near -1.3 dBTP, so the full gain to
# -16 could pass the -1 dBTP limit. Never a limiter on the music: it plays a fraction of a dB under -16 instead.
raw_tp = 20 * np.log10(np.max(np.abs(resample_poly(y, 4, 1, axis=0))) + 1e-12)
gain = min(TARGET - before, -1.2 - raw_tp)
y = y * 10 ** (gain / 20)
tp = 20 * np.log10(np.max(np.abs(resample_poly(y, 4, 1, axis=0))) + 1e-12)
assert tp < -1.0, f'true peak {tp:.2f} dBTP'
sf.write(OUT, y, sr, subtype='PCM_24')
print(f'{OUT}: {n / sr:.3f} s, lag {lag} samples, {meter.integrated_loudness(y):.2f} LUFS, true peak {tp:.2f} dBTP, '
      f'last sample {np.abs(y[-1]).max():.1e}')
