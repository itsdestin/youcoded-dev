// Round 15, "Make it mine" 15 s cut (key "mim15"): the middle of the film, 5.6 s to 13.1 s (225 frames).
//
// WHY this exists (owner, campaign-films-14, MIM15-1, "no"): "the pause/wait at 4-7s is unnecessarily long,
// and the finance/home sections missed the point of our earlier revisions. they're supposed to emphasize the
// customizability of the app, whereas this looks like its advertising an app that does smarthome/finances
// (doesn't show the build)". Round 14 cut finished home and money pages out of the 60 s film, under a second
// each. "The point" (round-2 deck S-5): "focus much more on the ease of personalization and customizability
// and fully-from-scratch functionality", shown as the person asking and youcoded making it. So this part is
// ONE ask and what it makes, nothing else:
//   5.600  bar 4      close on the message box: "can you put my smart home and bank stuff in here?" typed
//                     (true speed) and left a moment to read (on screen 3.6 s; the brand rule for 10 words
//                     is 3.7 s, and it is read as it is typed)
//   8.433  bar 5 b3   sent: the camera eases back; the request is a bubble at the top, the app works
//                     ("Creating 2 files", then "Created 2 files"): the build, in the app's own words
//   9.367  bar 6      the Home it made, building in (the staged page, inside the app's real page view)
//  11.233  bar 7      the Finance it made, connecting and counting up
//  13.100             (the end card follows, cut on from round 13's film)
// WHY one request for both: the brand reading time does not allow two readable requests plus two builds in
// the 7.5 s the music leaves; one request that asks for both keeps both things he asked for ("cram in ...
// smarthome/finance"), each starting from the person asking.
// WHY re-filmed (scenes/r15-ask.json): the 60 s film's home and money chats wear the desert look; the 15 s cut
// has ONE look change (purple to Golden Sunbreak), so the asking is filmed again in Golden Sunbreak. Every
// frame of the window is the real app (record.mjs, the photo-only build); only the page content is staged.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { useCurrentFrame } from 'remotion';
import { FPS } from '../brand';
import { Day, mark } from '../kit';
import { AppWindow, BOX, CHAT, CSS, PAGE, TYPE, camAt, type Key, type Seg } from './take2';
import { HomeUI, MoneyUI, PageWallpaper } from './take2-ui';

export const MIM15_R15_FRAMES = 225;
const C = 'r15-ask';
const m = (label: string, edge: 'start' | 'end' = 'start') => mark(C, label, edge);
// The cuts, in this composition's time (film time minus 5.6 s). Each is the frame at or before its beat on the
// 128 bpm grid (beat 0.46875 s): bar 5 beat 3 = 8.4375 -> frame 253; bar 6 = 9.375 -> 281; bar 7 = 11.25 -> 337.
const T_SEND = 85 / FPS, T_HOME = 113 / FPS, T_MONEY = 169 / FPS, T_END = MIM15_R15_FRAMES / FPS;
// the 10th frame after the send, 0.28 s after Enter (measured in r15-ask: the file-name card shows 7.53-7.58 s, Enter 7.247)
const T_CARD = 95 / FPS, CARD_SKIP = 0.08;

const SEGS: Seg[] = [
  // WHY from 0.15 s before the first letter: the box is seen with its caret for an instant, then the typing
  // runs at true speed (22 letters a second) and ends 0.44 s before the send.
  { clip: C, from: m('type1') - 0.15, at: 0, out: T_SEND },
  // WHY the wait before Enter is jumped (as take2 did): the read hold is already in the shot above
  { clip: C, from: m('send1') - 0.05, at: T_SEND, out: T_CARD },
  // WHY a 0.08 s skip here: for about two frames (0.28-0.33 s after Enter) the app's first work card reads
  // "Creating a file · page.json", a file name (developer words); it then reads "Creating 2 files". Skipping
  // those frames, while the card's text is changing anyway, keeps the build in plain words: "Creating 2 files",
  // "+1 completed", and the Home and $ buttons arriving in the title bar.
  { clip: C, from: m('send1') - 0.05 + (T_CARD - T_SEND) + CARD_SKIP, at: T_CARD, out: T_HOME },
  { clip: C, from: m('pagehold'), at: T_HOME, out: T_MONEY },
  { clip: C, from: m('pagehold2'), at: T_MONEY, out: T_END },
];

const CAM: Key[] = [
  TYPE(0), TYPE(T_SEND),
  // sent: ease back to the whole window (decelerating) so the request bubble and the app working are both seen
  CHAT(T_SEND + 0.5, 0.95, 'out'), CHAT(T_HOME, 0.94),
  PAGE(T_HOME, 0.91), PAGE(T_MONEY, 0.935),
  PAGE(T_MONEY, 0.91), PAGE(T_END, 0.935),
];

// WHY 999 for every later change: only the making is shown (the page building in), not the refinements
const HOME_T = { build: T_HOME, tabOut: 999, tabBack: 999, bigger: 999, ceiling: 999, thermo: 999, scene: 999 };
const MONEY_T = { connect: T_MONEY, bills: 999 };

export const Mim15R15: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const [, z, fx, fy] = camAt(CAM, t);
  const W = BOX.w / CSS, H = BOX.h / CSS;
  // WHY pace 3.5 (fresh review, round 15): at take2's pace the Home was complete 0.4 s into its 1.9 s shot and
  // then sat still, a finished dashboard, the exact read the owner rejected ("doesn't show the build"). At 3.5
  // its cards arrive one after another over about 1.4 s (lights panel, thermostat, each light, scenes, speaker),
  // and the page sits finished only for the last half second before the Finance.
  const content = t >= T_HOME && t < T_MONEY ? <HomeUI W={W} H={H} T={HOME_T} pace={3.5} />
    : t >= T_MONEY ? <MoneyUI W={W} H={H} T={MONEY_T} /> : undefined;
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <AbsoluteFill><Day /></AbsoluteFill>
      {/* WHY Golden Sunbreak's wallpaper behind the staged pages: the one look the person chose (see take2-ui PageWallpaper) */}
      <PageWallpaper.Provider value="footage/r15-golden-sunbreak.jpg">
        <AppWindow segs={SEGS} content={content} z={z} cx={960} cy={540} fx={fx} fy={fy} />
      </PageWallpaper.Provider>
    </AbsoluteFill>
  );
};
