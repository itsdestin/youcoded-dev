"""Make it mine, 15 s feed cut, ROUND 15 (key "mim15"): one look change, then ONE ask and what it makes.

Measured, never heard: nobody here can listen.

HIS NOTE (campaign-films-14, MIM15-1, "no"): "the pause/wait at 4-7s is unnecessarily long, and the
finance/home sections missed the point of our earlier revisions. they're supposed to emphasize the
customizability of the app, whereas this looks like its advertising an app that does smarthome/finances
(doesn't show the build)". "The point" is his round-2 deck answer S-5: show the person asking and
youcoded making it ("focus much more on the ease of personalization and customizability and
fully-from-scratch functionality"), not finished dashboards.

THE NEW PICTURE (one 128 bpm grid, a bar = 1.875 s, each cut on the frame at or just before its line;
450 frames at 30 fps; the cut command is CUT below):
   0.000  bar 1      the plain lavender app: "can i change how this whole thing looks?", then "idk. kinda
                     rainy anime tokyo" (round 13's own-15s frames 0-111, unchanged)
   3.733  bar 3      THE ONE LOOK CHANGE: Golden Sunbreak lands and the camera eases back (round 13's
                     frames 112-167, true speed). WHY it ends at bar 4 (5.6 s), not bar 5 (7.5 s): his
                     "pause/wait at 4-7s is unnecessarily long". The look now holds 1.87 s (was 3.77 s,
                     the last 2.5 s of it slowed down); the camera's pull-back finishes at about 5.0 s.
   5.600  bar 4      close on the message box, in the look he just chose: "can you put my smart home and
                     bank stuff in here?" typed (true speed, finished at about 8.0 s) and left to read
   8.433  bar 5 b3   sent: the camera eases back, the request sits at the top as a bubble and the app
                     works: "Creating 2 files", "+1 completed", the Home and $ buttons appear in its title bar
   9.367  bar 6      the Home it made, building in, inside the app's page view
  11.233  bar 7      the Finance it made: "Connecting to First Harbor Bank...", then the balances count up
  13.100  bar 8      the name (round 13's end card), held to 15.0 s
The middle (5.6-13.1 s) is the Remotion composition "mim15-r15"
(scripts/campaign/film/src/round2/mim15-r15.tsx), filmed fresh from scenes/r15-ask.json with record.mjs
in Golden Sunbreak so no second look ever appears (round 14's home and money pages showed the desert).

THE MUSIC: NOT ONE NOTE CHANGED from round 11's approved own15 (the same piece, film_r11_own15.piece, the
same seed, chords, tune, shape, level, ending and 0.12 s lag; the delivered sound is round 14's stream,
copied byte for byte). WHY no re-fit was needed: every new cut is on its grid, and its moments now fall on
the new picture's moments even better than in round 14:
  - bars 1-3 (0-5.6 s): the opening he praised and the Tokyo turn (Cm11, the tune's first phrase), the
    same picture as before;
  - bar 4 (5.625 s, Cm9, the tune settling on E-flat 5): the request starts being typed;
  - bar 5 (7.5 s, Bb9sus, the tune climbing F5 / G5 / A-flat 5 on beats 1, 2 and 3): the request is
    finished and read, and it is SENT on beat 3, with the held A-flat 5, the "wants to go home" chord;
  - bar 6 (9.375 s, E-flat major 9, the tune's top note B-flat 5): the Home appears and builds: the
    music's payoff lands on the first thing made;
  - bar 7 (the 2-beat bar) and the pick-up: the Finance counting up; the name lands at 13.125 s as before.
Changing any of it would change the music he liked to fit a picture it already fits.
"""
import film_r11_own15 as R11O
import recipes as R
from films import Film

KEY = "mim15"
SRC15 = "/home/destin/Documents/youcoded-campaign/round13/films/own-15s-wide.mp4"
MID = "/home/destin/youcoded-dev/worktrees/sessions/marketing-suite/scripts/campaign/film/out/r15/mim15-mid.mp4"
SOUND = "/home/destin/Documents/youcoded-campaign/round14/films/mim-15s-wide.mp4"   # its audio stream, copied
LAG = R11O.LAG                                    # 0.12 s, as approved in round 11

# Frames: 168 (opening and the look) + 225 (the ask and what it makes) + 57 (the name) = 450.
# WHY round 13's frames for the opening and the name: they are the frames he approved; only the middle is new.
CUT = ("ffmpeg -y -i " + SRC15 + " -i " + MID + " -filter_complex \""
       "[0:v]trim=start_frame=0:end_frame=168,setpts=PTS-STARTPTS,scale=1920:1080,setsar=1[a];"
       "[1:v]fps=30,trim=end_frame=225,setpts=PTS-STARTPTS,scale=1920:1080,setsar=1[b];"
       "[0:v]trim=start_frame=393:end_frame=450,setpts=PTS-STARTPTS,scale=1920:1080,setsar=1[c];"
       "[a][b][c]concat=n=3:v=1:a=0[v]\" -map '[v]' -an -c:v libx264 -crf 16 -pix_fmt yuv420p -r 30 pic.mp4"
       " && ffmpeg -y -i pic.mp4 -i " + SOUND + " -map 0:v -map 1:a -c copy -t 15 mim-15s-wide.mp4")

BRIEF = R.Brief("type-only", 15.0, ("quick", "bright", "playful", "warm"), "present",
                moments=[(2 * 1.875, "turn: Tokyo"), (5 * 1.875, "payoff: the Home it made")],
                logo_at=R11O.LAND,
                picture=[(0.0, "can i change how this whole thing looks?"), (3.733, "Golden Sunbreak (Tokyo)"),
                         (5.6, "can you put my smart home and bank stuff in here?"), (8.433, "sent: creating 2 files"),
                         (9.367, "the Home it made"), (11.233, "the Finance it made"),
                         (13.1, "youcoded.ai (name)"), (15.0, "end")])

# WHY R11O.piece and nothing else: the exact round-11 score (see the docstring)
FILMS = [Film("mim15-r15", R11O.piece("mim15-r15", "straight"), picture=BRIEF.picture, copy_to=None)]

if __name__ == "__main__":
    print(CUT)
