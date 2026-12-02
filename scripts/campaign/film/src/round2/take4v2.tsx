// Round 14, take 4, variant 2: "the pull-back". 14 s. Music: songbook src/film_r14_purple.py, cut "v2" (the calmest).
// THE IDEA: one continuous camera move. It opens so close on the real app's own model chip that "Sonnet 4.6" is the
// biggest thing on screen, in an orange app. The app changes colour and model in place (green, GPT 5.1; blue, Gemini 3
// Pro) while the camera keeps pulling back: the chip, then the message box, then the whole app, and then the app
// turns out to be one of twenty-five real youcoded apps, every one a different colour, a wall of them. The centre one
// becomes youcoded purple: "youcoded.ai is the new everything." The thing to remember: one app, then everything.
// The sentence stays small under the picture; the change of colour IS the event (the picture leads, not the words).
// THE APP: the real photographs from take4-stills.mjs (practice build, never the running app), each whole and never
// covered: the words sit below the app at every moment of the move. Close up, the frame's edge crops the app the way
// any close-up does; the move then shows every app whole.
import React from 'react';
import { AbsoluteFill, Audio, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { EASE_OUT, FPS } from '../brand';
import { useU } from '../kit';
import table from './take4-cues.json';
import { Cue, Field, Fine, FirstWord, HEAVY, ROW, SHOT_H, SHOT_W, audioOf, clamp, cueAt, cuesOf, framesOf, inkFor, photo, startOf } from './take4-r14';

const CUES = cuesOf('v2');
export const T4V2_FRAMES = framesOf('v2');
const STARTS = CUES.map(startOf);
const LAST = CUES.length - 1;
// Every photograph of the app (the 30 s film's 26 looks), for the wall around the centre app.
// WHY youcoded's own look is left out (round 14 review): the wide wall used all 26, so a second youcoded-purple app
// sat at the bottom-right corner beside the centre one on the ending, and "the one that turns purple" had a twin
const ALL: Cue[] = (table.cues as Omit<Cue, 'still'>[]).map((c, k) => ({ ...c, still: `${String(k).padStart(2, '0')}-${c.look}.png` }))
  .filter((c) => c.look !== 'youcoded');
// WHY a fixed shuffle (not the table order): neighbouring tiles in the table's order run through similar hues
// (mint, coral...), so the wall would read as bands; a fixed order keeps it varied and identical on every render
// (25 entries: youcoded's own look is not on the wall; the wide wall's 26th neighbour repeats the first, indigo,
// at the far corner from it)
const ORDER = [17, 3, 22, 9, 14, 0, 19, 6, 24, 11, 2, 21, 8, 15, 4, 23, 10, 1, 18, 13, 5, 20, 7, 16, 12];
// the looks re-photographed at 6x (take4-stills.mjs --only 0,1,2,3,4,5,6 --dpr 6 --out public/stills/take4-hd)
const HD = new Set(['00-orange.png', '01-green.png', '02-blue.png', '03-pink.png', '04-teal.png', '05-gold.png', '06-mint.png']);
const G = 110;                                   // the gap between apps on the wall, photograph px
// WHY the move ends at 10.8 s: the wall is complete just before the name (11.0 s) and holds still under it
const MOVE_END = 10.8 * FPS;
const ZOOM = Easing.bezier(0.55, 0, 0.6, 1);     // slow off the close-up, fastest through the reveal, eased to rest

export const Take4V2: React.FC = () => {
  const frame = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const u = useU();
  const tall = H > W;
  const i = Math.max(0, cueAt(CUES, frame));
  const cue = CUES[i], prev = CUES[Math.max(0, i - 1)];
  const since = frame - STARTS[i] + 1;

  // THE WALL: tall 5 x 5, wide 9 x 3; the current app in the middle.
  const cols = tall ? 5 : 9, rows = tall ? 5 : 3;
  // WHY the centre app in the BOTTOM row (first render had it in the middle): the rows below it slid up under the
  // words mid-move, covering apps with type; with nothing below it the wall only ever grows upward from the chip
  const cc = Math.floor(cols / 2), rc = rows - 1;
  const pitchX = SHOT_W + G, pitchY = SHOT_H + G;
  // Where the wall rests: tall in the band between the top 12 % and the words; wide above the words.
  const region = tall ? { x: 0.08 * W, y: 0.12 * H, w: 0.84 * W, h: 0.5 * H } : { x: 0.08 * W, y: 0.08 * H, w: 0.84 * W, h: 0.55 * H };
  const s1 = Math.min(region.w / (cols * pitchX - G), region.h / (rows * pitchY - G));
  // The close-up: the model chip ("Sonnet 4.6", photograph x 24-272) about 0.62 of the width (tall) / 0.36 (wide),
  // so the model's name is the biggest thing on screen. WHY the 6x photographs for the centre app (take4-hd/, the
  // same app re-photographed by take4-stills.mjs --dpr 6): at this size the 3x ones would be enlarged 2.7 times.
  const CHIP = { x: 24, w: 248 };
  const s0 = tall ? (0.62 * W) / CHIP.w : (0.36 * W) / CHIP.w;
  const q = ZOOM(Math.min(1, frame / MOVE_END));
  const s = Math.exp(Math.log(s0) + (Math.log(s1) - Math.log(s0)) * q);
  // The camera holds ONE point of the centre app the whole way, its model chip, and slides where on screen that
  // point sits: from the middle of the frame (the close-up) to where the finished wall is centred in its band.
  // WHY pinned to the chip (first plan moved it to the app's centre): the chip is the app's bottom edge, so the app
  // only ever grows UPWARD from just above the words and never passes under them; a moving point let the app's
  // lower half slide over the sentence mid-move.
  const fx = CHIP.x + CHIP.w / 2, fy = ROW.y + ROW.h / 2;
  const gcx = ((cols - 1) / 2 - cc) * pitchX + SHOT_W / 2, gcy = ((rows - 1) / 2 - rc) * pitchY + SHOT_H / 2;
  const axEnd = region.x + region.w / 2 + (fx - gcx) * s1;
  const ayEnd = region.y + region.h / 2 + (fy - gcy) * s1;
  const ax = interpolate(q, [0, 1], [W / 2, axEnd]);
  const ay = interpolate(q, [0, 1], [tall ? 0.56 * H : 0.52 * H, ayEnd]);

  // The field behind the apps: the current colour while the app fills the frame, then the brand's lavender once the
  // wall arrives (at gold, 8 s). WHY: on the wall, many colours at once ARE the picture; a full colour field behind
  // them would fight it, and the later changes then touch only the centre app (gentler, and inside the flash limit).
  const wallAt = STARTS[5];
  const onWall = frame >= wallAt;
  const fieldCue = onWall ? CUES[LAST] : cue;
  const fieldPrev = onWall ? (frame - wallAt < 10 ? CUES[4] : CUES[LAST]) : prev;
  const fieldP = onWall ? interpolate(frame - wallAt, [0, 10], [0, 1], clamp) : i === 0 ? 1 : interpolate(since, [0, 5], [0, 1], clamp);
  const color = inkFor(onWall ? undefined : cue);
  const light = color === '#FFFFFF';

  // The centre app on the ending: lifts a little toward the viewer.
  // WHY 1.12 (first render 1.22): bigger, it spread over its neighbours' edges, covering other apps; at 1.12 it grows
  // into the gap between apps and touches none
  // WHY the others now step back (round 14 review, end frames): at 1.12 on its own the purple app was hard to find
  // among 25 pastel apps on a lavender field, so the film's payoff ("the middle one is us") did not land. The other
  // apps ease back a little (0.94, 75 % strength) while it lifts to 1.16 with a soft brand-purple glow around it,
  // outside the photograph; nothing covers any app (the gaps measured: 145 px across, 159 px up, apps need 94/130).
  const endP = interpolate(frame, [STARTS[LAST], STARTS[LAST] + 18], [0, 1], { ...clamp, easing: EASE_OUT });
  const lift = 1 + 0.16 * endP;
  const tiles: React.ReactElement[] = [];
  let n = 0;
  for (let rr = 0; rr < rows; rr++) for (let c = 0; c < cols; c++) {
    const centre = rr === rc && c === cc;
    const pic = centre ? cue : ALL[ORDER[n++ % ORDER.length]];
    const wx = (c - cc) * pitchX, wy = (rr - rc) * pitchY;
    const x = ax + (wx - fx) * s, y = ay + (wy - fy) * s;
    const w = SHOT_W * s, h = SHOT_H * s;
    if (x > W || y > H || x + w < 0 || y + h < 0) continue;
    const k = centre ? lift : 1 - 0.06 * endP;
    // WHY the other apps fade in as the camera pulls back (first wide render): in the wide close-up the app beside
    // the centre one was already in frame, a stray corner and button the viewer could not place
    const nOp = centre ? 1 : interpolate(q, [0.22, 0.4], [0, 1], clamp) * (1 - 0.25 * endP);
    const glow = centre && endP > 0 ? `, 0 0 ${140 * s}px ${30 * s * endP}px rgba(151,80,170,${0.55 * endP})` : '';
    tiles.push(
      <div key={`${rr}-${c}`} style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 64 * s, overflow: 'hidden',
        transform: `scale(${k})`, zIndex: centre ? 2 : 1, opacity: nOp,
        boxShadow: `0 ${30 * s}px ${90 * s}px rgba(20,11,30,${centre ? 0.34 : 0.2})${glow}` }}>
        <Img src={centre && HD.has(pic.still) ? staticFile(`stills/take4-hd/${pic.still}`) : photo(pic)} style={{ width: '100%', height: '100%', display: 'block' }} />
      </div>);
  }

  // The words: small, under the picture, left-aligned. WHY a plain cut on the change with a short rise (as the 30 s
  // film's Word): the picture carries the change; the sentence only confirms it.
  const size = 4 * u;
  // WHY 0.65 (first render 0.665): the end line's descender ran into the small print
  const textY = tall ? 0.65 * H : 0.68 * H;
  const rise = (changed: boolean) => (changed && i > 0 ? interpolate(since, [0, 7], [0.9 * u, 0], { ...clamp, easing: EASE_OUT }) : 0);
  const op = (changed: boolean) => (changed && i > 0 ? interpolate(since, [0, 5], [0.35, 1], clamp) : 1);
  const aCh = cue.a !== prev.a, bCh = cue.b !== prev.b;
  return (
    <AbsoluteFill>
      <Field c={fieldPrev} />
      <Field c={fieldCue} opacity={fieldP} />
      {tiles}
      <div style={{ position: 'absolute', left: 0.08 * W, top: textY }}>
        <div style={{ ...HEAVY, fontSize: size, color }}>
          <span style={{ display: 'inline-block', transform: `translateY(${rise(aCh)}px)`, opacity: op(aCh) }}><FirstWord c={cue} size={size} light={light} /></span>{' is the new'}
        </div>
        <div style={{ ...HEAVY, fontSize: size * 1.9, letterSpacing: '-0.055em', color, marginTop: 0.1 * size }}>
          <span style={{ display: 'inline-block', transform: `translateY(${rise(bCh)}px)`, opacity: op(bCh) }}>{cue.b}.</span>
        </div>
      </div>
      <Fine x={0.08 * W} y={tall ? 0.795 * H : 0.92 * H - 0.4 * u} size={1.35 * u} color={color} />
      <Audio src={audioOf('v2')} />
    </AbsoluteFill>
  );
};
