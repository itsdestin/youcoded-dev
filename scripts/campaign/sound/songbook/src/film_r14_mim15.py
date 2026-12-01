"""Make it mine, 15 s feed cut, ROUND 14 (key "mim15"): one theme change, then the home and the money.

Measured, never heard: nobody here can listen.

HIS NOTE (campaign-films-13, MIM15-1, "no"): "i think the 15s cut should be just one theme change and
cram in shorter smarthome/finance cuts." Round 11's music for this cut (film_r11_own15.py) is the one
he called "the most good 'base' sound i've heard yet ... truly nice/hopeful and well composed" (its
first 5 seconds), so the task was: keep that music's opening exactly, re-fit the rest as little as
possible.

THE NEW PICTURE (one 128 bpm grid, a bar = 1.875 s, every scene cut at the frame at or just before
its bar line, as round 11; the cut command is CUT below, 450 frames at 30 fps):
   0.000  bar 1   the plain lavender app: "can i change how this whole thing looks?" typed and sent,
                  then "idk. kinda rainy anime tokyo" typed (round 11's frames 0-111, unchanged)
   3.733  bar 3   THE ONE THEME CHANGE: the app turns to Golden Sunbreak, the rainy Tokyo rooftop
                  (round 11's frames 112-199: the look landing and settling; its slow last stretch
                  at two-thirds speed, see SHOTS; the push into the message box and the
                  "actuallyyy gimme desert" typing that followed are cut, so the desert never appears)
   7.500  bar 5   the home page (the approved 60 s film at 22.18 s: lights and thermostat, then on
                  beat 2 it rearranges into the rooms tab)
   8.433  bar 5.3 the sliders grow bigger (60 s film 26.75 s)
   9.367  bar 6   the bank balances count up (60 s film 32.52 s: the page fades in over the
                  desert wallpaper until about 32.48 s, so the shot starts after it)
  10.300  bar 6.3 the recurring bills found (60 s film 39.40 s, the total counting up)
  11.233  bar 7   the kawaii morning email slides in beside the bills (60 s film 43.14 s), through the
                  2-beat bar and the logo's two pick-up beats
  13.100  bar 8   the name (round 13's end card: the joined youcoded.ai logo), held to 15.0 s
WHY Tokyo is the one change, not the desert: it is the change the person asks for on the plain app
("idk. kinda rainy anime tokyo type vibe?"); the desert is asked for with "actuallyyy", which only
makes sense after Tokyo. Purple to a painted rainy rooftop is also the biggest jump in look the
footage has. The home and money shots are the page view only (dark pages on the light backdrop), so
no second wallpaper is ever shown. WHY two-beat shots in the montage: he asked to "cram in shorter"
cuts; at 128 a two-beat shot is 0.94 s, the shortest that still lets a page be read as a page.

THE MUSIC: NOT ONE NOTE CHANGED from round 11's approved own15 (the same piece, rendered by
film_r11_own15.piece, the same seed, the same chords, tune, shape, level and ending; the same
0.12 s lag after the picture). WHY no change was needed: the new cuts all land on its grid, and its
moments still fall on the new picture's moments:
  - bars 1-4 (0-7.5 s): the opening and the Tokyo turn are the same picture as before, so the
    music there is exactly what he praised;
  - bar 5 (7.5 s): Bb9sus, and the tune's climb F5 / G5 / A-flat 5 struck on beats 1, 2 and 3. The
    home page cut is beat 1, its rearrange is beat 2, the sliders cut is beat 3: the three climbing
    notes now each land with a picture change (they used to sit under "actuallyyy" typing);
  - bar 6 (9.375 s): E-flat major 9 and the tune's top note B-flat 5 on the balances cut (it used to
    land on the desert); the bills cut is beat 3, inside the held note;
  - bar 7 (the 2-beat bar) and the pick-up carry the email, and the name lands at 13.125 s as before.
Re-writing any of it would have changed the music he liked to fit a picture it already fits.
"""
import film_r11_own15 as R11O
import recipes as R
from films import Film

KEY = "mim15"
SRC60 = "/home/destin/youcoded-dev/worktrees/sessions/marketing-suite/scripts/campaign/film/out/r10/mim-recut.mp4"
SRC15 = "/home/destin/Documents/youcoded-campaign/round13/films/own-15s-wide.mp4"
LAG = R11O.LAG                                    # 0.12 s, as approved in round 11


def _seg(label, src_input, start, frames, slow=1.0):
    # WHY trim by frame count after fps=30: each shot ends on the frame at or before its bar/beat line.
    # A whole-number start is a frame index into round 13's 15 s cut (kept frame-exact); a float is
    # seconds into the 60 s film. `slow` > 1 stretches the shot, its in-between frames blended (the
    # framerate filter) rather than repeated, so a slow camera drift does not stutter.
    first = f"trim=start_frame={start}" if isinstance(start, int) else f"trim=start={start}"
    if slow != 1.0:
        mid = f"setpts=(PTS-STARTPTS)*{slow},framerate=fps=30"
    else:
        mid = "setpts=PTS-STARTPTS,fps=30"
    return (f"[{src_input}:v]{first},{mid},"
            f"trim=end_frame={frames},setpts=PTS-STARTPTS,scale=1920:1080,setsar=1[{label}]")


# The shots: (input, start in that input, frames[, slow]). Frames: 112+38+75+28+28+28+28+56+57 = 450.
# WHY the Tokyo shot in two parts: in round 11's cut the camera pushes into the empty message box from
# frame 200 and "actuallyyy" is typed from frame 223; this cut keeps only the look change (frames
# 112-199), so its last stretch, a slow settling drift with almost no motion (frames 150-199, measured
# frame-to-frame change under 1.6 of 255), is played at two-thirds speed to fill to the bar line. The
# fast pull-back as the look lands (112-149) plays at its true speed.
SHOTS = [(1, 0, 112),          # the plain app (round 11 frames 0-111)
         (1, 112, 38),         # Golden Sunbreak lands, the camera easing back (round 11 frames 112-149)
         (1, 150, 75, 1.5),    # Golden Sunbreak settles (round 11 frames 150-199 at 0.67x)
         (0, 22.18, 28),       # home page, rearranging on beat 2
         (0, 26.75, 28),       # sliders bigger
         (0, 32.52, 28),       # balances (from 32.52: before it the desert shows through the page fading in)
         (0, 39.40, 28),       # bills found, the total counting up
         (0, 43.14, 56),       # the kawaii email
         (1, 393, 57)]         # the end card (round 13's, joined logo)
# REVIEW FIX (round 14, fresh reviewer): the bills shot (s6) and the email shot (s7) show the SAME
# finance page, but the bills shot ends on the window filling the frame (box x 204-1715, y 25-1054 on
# its last frame) and the email shot opens on it 29 % smaller and 270 px further left (x 155-1223,
# y 176-903), because the 60 s film had a chat scene between them. Cut straight together, the page
# visibly snapped smaller in one frame (a jump cut). WHY this fix: over the bills shot's last 10
# frames (10.90-11.23 s, after the count-up has settled) the camera pulls back, eased, from the full
# frame to exactly the email shot's first framing, so the cut at the bar line is invisible and the
# email slides in on a still page. It only moves and scales the whole real capture (a camera move, as
# the 60 s film uses); nothing on the app's interface is covered, drawn or changed. The space the
# shrinking frame uncovers is filled by the email shot's own first frame, so the background matches.
PULL_FRAMES = 10                                  # 0.33 s, ending on the bar-7 cut
PULL_SCALE = 0.7067                               # 1068/1511 (width) and 727/1029 (height), measured
PULL_X, PULL_Y = 10.83, 158.3                     # top-left of the scaled frame on its last pull frame
_E = f"(min(t*30/{PULL_FRAMES - 1}\\,1)*min(t*30/{PULL_FRAMES - 1}\\,1)*(3-2*min(t*30/{PULL_FRAMES - 1}\\,1)))"


def _pullback():
    keep = SHOTS[6][2] - PULL_FRAMES
    return (f"[s6]split[s6a][s6b];[s6a]trim=end_frame={keep}[s6k];"
            f"[s6b]trim=start_frame={keep},setpts=PTS-STARTPTS,"
            f"scale=w='trunc(1920*(1-{1 - PULL_SCALE:.4f}*{_E})/2)*2':h='trunc(1080*(1-{1 - PULL_SCALE:.4f}*{_E})/2)*2':eval=frame[s6z];"
            f"[s7]split[s7m][s7p];[s7p]trim=end_frame=1,loop=loop={PULL_FRAMES - 1}:size=1,setpts=N/30/TB[plate];"
            f"[plate][s6z]overlay=x='{PULL_X}*{_E}':y='{PULL_Y}*{_E}':eval=frame:shortest=1[s6p];"
            f"[s6k][s6p]concat=n=2:v=1:a=0[s6f]")


_ORDER = ["s0", "s1", "s2", "s3", "s4", "s5", "s6f", "s7m", "s8"]
CUT = ("ffmpeg -y -i " + SRC60 + " -i " + SRC15 + " -filter_complex \""
       + ";".join(_seg(f"s{i}", *shot) for i, shot in enumerate(SHOTS)) + ";"
       + _pullback() + ";"
       + "".join(f"[{s}]" for s in _ORDER) + f"concat=n={len(_ORDER)}:v=1:a=0[v]\""
       + " -map '[v]' -an -c:v libx264 -crf 16 -pix_fmt yuv420p mim15-picture.mp4")

BRIEF = R.Brief("type-only", 15.0, ("quick", "bright", "playful", "warm"), "present",
                moments=[(2 * 1.875, "turn: Tokyo"), (4 * 1.875, "home"), (5 * 1.875, "money")],
                logo_at=R11O.LAND,
                picture=[(0.0, "can i change how this whole thing looks?"), (3.733, "Golden Sunbreak (Tokyo)"),
                         (7.5, "home page"), (8.433, "sliders bigger"), (9.367, "balances"),
                         (10.3, "bills"), (11.233, "kawaii email"), (13.1, "youcoded.ai (name)"), (15.0, "end")])

# WHY R11O.piece and nothing else: the exact round-11 score (see the docstring)
FILMS = [Film("mim15-r14", R11O.piece("mim15-r14", "straight"), picture=BRIEF.picture, copy_to=None)]

if __name__ == "__main__":
    print(CUT)
