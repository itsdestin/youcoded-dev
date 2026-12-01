# Own everything (take3), round 14: the delivered soundtracks, made from the songbook's render of the NEW score
# (scripts/campaign/sound/songbook/src/film_r14_own.py) without changing a note.
#
# Inputs (render.sh r14-own, from the songbook):  out/films/r14-own-no-pen.wav  -> version a, the music alone
#                                                 out/films/r14-own.wav         -> version b, + the soft pencil
# Outputs: public/audio/own-r14-a.wav, own-r14-b.wav, which take3.tsx plays (prop pen="a" | "b").
#
# Only two things change, none of them musical:
#  1. WHY 0.15 s later (exactly 7200 samples at 48 kHz): Destin's alignment pick "c" (the music about 0.15 s after
#     the picture). The score was rendered 0.15 s shorter than the film for exactly this, so its own ending and
#     fade finish on the film's last frame; nothing is cut off.
#  2. WHY -16.0 LUFS (or just under, see `gain`): every delivered film plays at one loudness. Both versions get the SAME gain (measured on a),
#     so the only difference between a and b is the pencil itself.
# (Round 13's version of this script delayed the approved round-8 file; that file is no longer used: its faint
#  strings and deep sine bass are now forbidden, and its timing no longer fits the cut.)
# Run from the film folder with the songbook's Python:  ../sound/felt-and-pulse/.venv/bin/python -I src/round2/take3-audio.py
import numpy as np
import pyloudnorm as pyln
import soundfile as sf
from scipy.signal import resample_poly

SB = '../sound/songbook/out/films/'
SRC = {'a': SB + 'r14-own-no-pen.wav', 'b': SB + 'r14-own.wav'}
LAG_S, TARGET, FILM_S = 0.15, -16.0, 379 / 30

gain = None
for k in ('a', 'b'):
    x, sr = sf.read(SRC[k], always_2d=True)
    lag = int(round(LAG_S * sr))
    n = int(round(FILM_S * sr))
    y = np.concatenate([np.zeros((lag, x.shape[1])), x])
    y = np.concatenate([y, np.zeros((max(0, n - len(y)), x.shape[1]))])[:n]
    meter = pyln.Meter(sr)
    before = meter.integrated_loudness(y)
    if gain is None:
        # WHY capped: the score's loudest moment (the logo chord) puts its true peak near -1.3 dBTP at the
        # songbook's -16.5 LUFS, so the full +0.5 dB would pass the -1 dBTP limit. Never a limiter on the music:
        # it plays a fraction of a dB under -16 instead (reported).
        raw_tp = 20 * np.log10(np.max(np.abs(resample_poly(y, 4, 1, axis=0))) + 1e-12)
        gain = min(TARGET - before, -1.2 - raw_tp)
    y = y * 10 ** (gain / 20)
    tp = 20 * np.log10(np.max(np.abs(resample_poly(y, 4, 1, axis=0))) + 1e-12)
    assert tp < -1.0, f'{k}: true peak {tp:.2f} dBTP'
    out = f'public/audio/own-r14-{k}.wav'
    sf.write(out, y, sr, subtype='PCM_24')
    print(f'{out}: {n / sr:.3f} s, lag {lag} samples, {meter.integrated_loudness(y):.2f} LUFS, true peak {tp:.2f} dBTP, '
          f'last sample {np.abs(y[-1]).max():.1e}')
