# Own everything (take3), round 13: the delivered soundtrack, made from the APPROVED round-8 mix without changing a note.
#
# Input: public/audio/sb-take3-mix.wav, the exact file heard in round 8 (round8/own-tall.mp4, -16.9 LUFS) and in the
#        music-review "align" clips. It is NOT re-rendered from film_own.py: a re-render today differs from it (the
#        toolkit's sound changed on 2026-11-25; measured 37 % RMS difference), and the approved music is this file.
# Output: public/audio/own-r13-mix.wav, which take3.tsx plays.
#
# Only three things change, none of them musical:
#  1. WHY 0.15 s later (exactly 7200 samples at 48 kHz): Destin's pick on the alignment review was "c" (the music about
#     0.15 s after the picture). That review's own-c-music-late.mp4 is this same mix delayed by exactly 0.150 s
#     (measured by cross-correlation, 0.9985 match); round 8's film still played it locked to the picture.
#  2. WHY -16.0 LUFS (was -16.9): every other delivered film is -16.0, so the campaign plays at one loudness. A plain
#     gain of about +0.9 dB; the true peak stays near -2.7 dBTP, under the -1 dBTP limit.
#  3. WHY a 0.10 s fade on the last samples: the delay pushes the last 0.15 s of the mix's own fade past the film's
#     end, so the cut would stop on a sound about 40 dB down instead of silence; this finishes it at zero.
# Run from the film folder with the songbook's Python:  ../sound/felt-and-pulse/.venv/bin/python -I src/round2/take3-audio.py
import numpy as np
import pyloudnorm as pyln
import soundfile as sf

SRC, OUT = 'public/audio/sb-take3-mix.wav', 'public/audio/own-r13-mix.wav'
LAG_S, TARGET, FADE_S = 0.15, -16.0, 0.10

x, sr = sf.read(SRC, always_2d=True)
n = len(x)
lag = int(round(LAG_S * sr))
y = np.concatenate([np.zeros((lag, x.shape[1])), x])[:n]          # same length (10.0 s) as the film
f = int(FADE_S * sr)
y[-f:] *= np.linspace(1.0, 0.0, f)[:, None]
meter = pyln.Meter(sr)
before = meter.integrated_loudness(y)
y = y * 10 ** ((TARGET - before) / 20)
after = meter.integrated_loudness(y)
# true peak by 4x oversampling, the same idea as the songbook's clipping check
from scipy.signal import resample_poly
tp = 20 * np.log10(np.max(np.abs(resample_poly(y, 4, 1, axis=0))) + 1e-12)
assert tp < -1.0, f'true peak {tp:.2f} dBTP'
sf.write(OUT, y, sr, subtype='PCM_24')
print(f'{OUT}: {n / sr:.3f} s, lag {lag} samples, {before:.2f} -> {after:.2f} LUFS, true peak {tp:.2f} dBTP, '
      f'first sample {np.abs(y[0]).max():.1e}, last sample {np.abs(y[-1]).max():.1e}')
