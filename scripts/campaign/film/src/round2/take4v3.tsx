// Round 14, take 4, variant 3: "three into one". 14 s. Music: songbook src/film_r14_purple.py, cut "v3".
// THE IDEA: who this ad is for pays for one assistant app and may be eyeing two others. The film opens on the words
// alone, "purple is the new", over the bare pulse. Then three real youcoded apps arrive one per beat, ON the three
// notes of the you-co-ded tune: an orange one with Sonnet in its model chip ("orange."), a green one with GPT
// ("green."), a blue one with Gemini ("blue."). Three apps side by side, the way people pay for them today. On the bar
// line they slide together into ONE app, the frame floods with its colour, and from then on that one app is every
// colour and every model, faster and faster, until it lands on youcoded purple: "youcoded.ai is the new everything."
// The thing to remember: three apps became one, on the brand's own three notes. The app sits INSIDE the sentence
// ("pink is the new [app] blue."), so the words and the app are read as one line, not a caption beside a picture.
// THE APP: the real photographs from take4-stills.mjs (practice build, never the running app), each whole; during the
// half-second merge the three copies pass over one another (they are becoming one), otherwise nothing overlaps.
import React from 'react';
import { AbsoluteFill, Audio, Img, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, EASE_IN_OUT, EASE_OUT } from '../brand';
import { useU } from '../kit';
import { Field, Fine, FirstWord, HEAVY, Reel, SHOT_H, SHOT_W, audioOf, clamp, cueAt, cuesOf, framesOf, inkFor, ink, photo, startOf } from './take4-r14';

const CUES = cuesOf('v3');
export const T4V3_FRAMES = framesOf('v3');
const STARTS = CUES.map(startOf);
const ONE = 3;                                    // the first cue after the merge (pink): from here, one app
// WHY the merge takes the 9 frames before the bar line: it ARRIVES on the cue frame (0.13 s before the bar's note,
// like every change), so the moving part sits at the end of the held blue note and the colour floods on the beat
const MERGE = 9;

type Box = { x: number; y: number; w: number };
const H_OF = (w: number) => (w * SHOT_H) / SHOT_W;

const Phone: React.FC<{ src: string; b: Box; u: number; opacity?: number; z?: number; shadow?: number }> = ({ src, b, u, opacity = 1, z = 1, shadow = 0.28 }) => (
  <div style={{ position: 'absolute', left: b.x, top: b.y, width: b.w, height: H_OF(b.w), opacity, zIndex: z,
    borderRadius: (b.w / 540) * 3 * u, overflow: 'hidden',
    boxShadow: `0 ${1.4 * u}px ${4.2 * u}px rgba(20,11,30,${shadow}), 0 0 0 ${(b.w / 540) * 0.6 * u}px #140B1E` }}>
    <Img src={src} style={{ width: '100%', height: '100%', display: 'block' }} />
  </div>
);
const lerpBox = (a: Box, b: Box, t: number): Box => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, w: a.w + (b.w - a.w) * t });

export const Take4V3: React.FC = () => {
  const frame = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const u = useU();
  const tall = H > W;
  const i = cueAt(CUES, frame);                   // -1 during the opening bar (the words alone)
  const cue = CUES[Math.max(0, i)], prev = CUES[Math.max(0, i - 1)];
  const since = i < 0 ? 0 : frame - STARTS[i] + 1;

  // ---------- geometry (u = short side / 60; margins 8 %; tall clears the top 12 % and bottom 20 %) ----------
  // WHY these sizes (first render): the three apps at 0.255 W sat high with the lower 40 % of the frame empty, and
  // the one app at 0.5 W read like round 13's "sentence beside a phone"; the one app is now the largest thing on
  // screen and the trio sits in the middle of the frame
  // WHY wide 5 u (render 1 at 6 u): the lead line's descenders reached the app's top edge
  const lead = tall ? 5.4 * u : 5 * u;
  const leadY = tall ? 0.12 * H : 0.08 * H;
  const trioGap = tall ? 0.025 * W : 3.4 * u;
  const trioW = tall ? (0.84 * W - 2 * trioGap) / 3 : (0.5 * H * SHOT_W) / SHOT_H;
  const trioY = tall ? 0.375 * H : 0.215 * H;
  const trioX0 = (W - (3 * trioW + 2 * trioGap)) / 2;
  const slot = (k: number): Box => ({ x: trioX0 + k * (trioW + trioGap), y: trioY, w: trioW });
  const oneW = tall ? 0.58 * W : (0.56 * H * SHOT_W) / SHOT_H;
  const one: Box = { x: (W - oneW) / 2, y: tall ? 0.245 * H : 0.2 * H, w: oneW };
  const capSmall = tall ? 3.8 * u : 4 * u;
  const capHero = tall ? 6.6 * u : 5.4 * u;
  const capTrioY = trioY + H_OF(trioW) + (tall ? 1.6 : 1.4) * u;
  const capOneY = one.y + H_OF(oneW) + (tall ? 1.3 : 0.9) * u;
  // The opening bar: the words alone, larger and lower (the frame's centre of attention), easing up to their place
  // as the first app arrives. WHY: two seconds of small words at the top of an empty frame read as a blank screen.
  const up = interpolate(frame, [STARTS[0] - 14, STARTS[0]], [0, 1], { ...clamp, easing: EASE_IN_OUT });
  const leadScale = 1 + 0.45 * (1 - up);
  const leadShift = (1 - up) * (tall ? 0.24 * H : 0.3 * H);

  // ---------- the merge ----------
  const m0 = STARTS[ONE] - MERGE;
  const mp = interpolate(frame, [m0, STARTS[ONE]], [0, 1], { ...clamp, easing: EASE_IN_OUT });
  const merged = i >= ONE;
  // The field: lavender while the three apps stand side by side, then the one app's colour. WHY lavender first:
  // three colours at once are the picture there; a field would have to pick one of them.
  const fieldP = merged ? (i === ONE ? interpolate(since, [0, 6], [0, 1], clamp) : interpolate(since, [0, 5], [0, 1], clamp)) : 0;
  const color = merged ? inkFor(cue) : C.plum;
  const light = color === '#FFFFFF';

  // ---------- the three apps arriving (cues 0, 1, 2: on the cell's B-flat, G and F) ----------
  const trio: React.ReactElement[] = [];
  if (!merged) {
    for (let k = 0; k < 3; k++) {
      if (i < k) continue;
      const t = frame - STARTS[k] + 1;
      const inP = interpolate(t, [0, 9], [0, 1], { ...clamp, easing: EASE_OUT });
      const from = slot(k);
      // arriving: rises a little into its slot; merging: slides into the one app's place
      const b0 = { ...from, y: from.y + (1 - inP) * 2.4 * u };
      const b = lerpBox(b0, one, mp);
      trio.push(<Phone key={k} src={photo(CUES[k])} b={b} u={u} opacity={Math.min(1, inP * 1.4)} z={k === 2 ? 3 : k === 0 ? 2 : 1} />);
    }
  }

  // ---------- the words ----------
  const align = 'center' as const;
  const lineStyle = (fs: number, c: string): React.CSSProperties => ({ ...HEAVY, fontSize: fs, color: c, textAlign: align });
  // the lead: "[colour] is the new"; tall on two lines (the end line "youcoded.ai is the new" is wider than the frame)
  const leadA = <Reel now={<FirstWord c={cue} size={lead} light={light} />} was={<FirstWord c={prev} size={lead} light={light} />}
    changed={i > ONE && cue.a !== prev.a} since={since} dur={8} size={lead} align={align} />;
  // WHY "purple" in the brand purple until the merge: the brand's one purple word per headline, and the word the
  // whole joke turns on; after the merge the words take the ink that reads on each colour
  const aWord = merged ? leadA : <span style={{ color: C.purple }}>purple</span>;
  const words = (
    <div style={{ position: 'absolute', left: 0, right: 0, top: leadY, transform: `translateY(${leadShift}px) scale(${leadScale})`, transformOrigin: '50% 0' }}>
      {tall
        ? <><div style={lineStyle(lead, color)}>{aWord}{' is'}</div><div style={lineStyle(lead, color)}>the new</div></>
        : <div style={lineStyle(lead, color)}>{aWord}{' is the new'}</div>}
    </div>);
  // the captions: one word under each of the three apps, then one big word under the one app
  const caps: React.ReactElement[] = [];
  if (!merged) {
    for (let k = 0; k < 3; k++) {
      if (i < k) continue;
      const t = frame - STARTS[k] + 1;
      const inP = interpolate(t, [0, 8], [0, 1], { ...clamp, easing: EASE_OUT });
      const sb = slot(k);
      const cx0 = sb.x + sb.w / 2, cx1 = W / 2;
      // WHY blue stays and grows while orange and green fade: the next line is "pink is the new blue."
      const keep = k === 2;
      const x = cx0 + (cx1 - cx0) * (keep ? mp : mp * 0.6);
      const y = capTrioY + (capOneY - capTrioY) * (keep ? mp : 0);
      const fs = keep ? capSmall + (capHero - capSmall) * mp : capSmall;
      // the colour word in its own colour while on lavender, deepened where it would not read (brand: readable)
      const hue = CUES[k].hex;
      const capInk = ink(hue) === C.plum ? C.plum : hue;
      caps.push(
        <div key={k} style={{ position: 'absolute', left: x, top: y + (1 - inP) * 1.2 * u, transform: 'translateX(-50%)',
          ...HEAVY, fontSize: fs, letterSpacing: '-0.05em', color: capInk, opacity: inP * (keep ? 1 : 1 - mp) }}>{CUES[k].b}.</div>);
    }
  }
  const hero = (
    <div style={{ position: 'absolute', left: 0, right: 0, top: capOneY, ...lineStyle(capHero, color), letterSpacing: '-0.055em' }}>
      <Reel now={<>{cue.b}.</>} was={<>{prev.b}.</>} changed={i > ONE && cue.b !== prev.b} since={since} dur={8} size={capHero} align={align} />
    </div>);

  return (
    <AbsoluteFill>
      <Field />
      {merged && i > ONE && <Field c={prev} />}
      {merged && <Field c={cue} opacity={fieldP} />}
      {trio}
      {merged && <Phone src={photo(cue)} b={one} u={u} shadow={light ? 0.4 : 0.26} />}
      {words}
      {caps}
      {merged && hero}
      {/* the small print from the first app on (models are named from then) */}
      {i >= 0 && <Fine x={0} y={tall ? 0.79 * H : 0.905 * H} size={1.35 * u} color={merged ? color : C.plum} align="center"
        opacity={interpolate(since + (i > 0 ? 99 : 0), [0, 8], [0, 1], clamp)} />}
      <Audio src={audioOf('v3')} />
    </AbsoluteFill>
  );
};
