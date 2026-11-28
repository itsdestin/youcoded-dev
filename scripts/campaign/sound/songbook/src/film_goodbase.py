"""The good base, as it is (goodbase.py), and two safe variations of it: the worked example for
"start from the good base, change one or two things" (SONGBOOK.md, Part 1).

    render.sh --notes goodbase-example
    render.sh --sketch goodbase-example goodbase-calm goodbase-lively

Measured, never heard: nobody here can listen. The base is own15's opening and purple's recipe
written down; the variations change two dimensions each and keep the tune and the chords.
"""
import goodbase as G
from films import Film

# WHY 15 s and 6 bars: the length of the clip he called "the most good base sound"
BASE = G.start("goodbase-example", 15.0, land=G.R.land_after(6, 120, "short"))
# calm: slower, and the pattern on quarter notes (two dimensions: tempo, pattern)
CALM = G.start("goodbase-calm", 15.0, land=G.R.land_after(5, 100, "short"), vary={"tempo": 100, "pattern": "quarters"})
# lively: faster, and the rock reaching one tone higher (two dimensions: tempo, pattern)
LIVELY = G.start("goodbase-lively", 15.0, land=G.R.land_after(6, 128, "short"), vary={"tempo": 128, "pattern": "rock-up"})
FILMS = [Film(p.name, p, copy_to=None) for p in (BASE, CALM, LIVELY)]
