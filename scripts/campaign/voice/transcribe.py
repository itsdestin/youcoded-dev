#!/usr/bin/env python3
"""Write down what a narration actually SAYS, with word times taken from the audio.

    <venv with faster-whisper>/bin/python -I transcribe.py <audio> <out.words.json>

WHY (round 13): the voice service's word list is the text we SENT it, not what was spoken, so it cannot
prove a read says the committed script (or never says a forbidden word); and its times were measured
padded by up to 0.7 s. A speech recogniser run locally (faster-whisper "small.en", from the local model
cache; nothing is sent anywhere) gives both: what was heard, and when. film_r13_screens.py aligns the two.
Output: [{"w", "start", "end", "p"}] (p = the recogniser's confidence in that word).
"""
import json
import subprocess
import sys

import numpy as np
from faster_whisper import WhisperModel

src, out = sys.argv[1], sys.argv[2]
model = WhisperModel("Systran/faster-whisper-small.en", device="cpu", compute_type="int8", local_files_only=True)
# WHY decoded by ffmpeg here: the installed PyAV is older than faster-whisper's own decoder expects
pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                     capture_output=True, check=True).stdout
segments, _ = model.transcribe(np.frombuffer(pcm, np.float32), word_timestamps=True, beam_size=5)
words = [dict(w=w.word.strip(), start=round(w.start, 3), end=round(w.end, 3), p=round(w.probability, 3))
         for s in segments for w in s.words]
with open(out, "w") as f:
    json.dump(words, f, indent=0)
print(" ".join(w["w"] for w in words))
