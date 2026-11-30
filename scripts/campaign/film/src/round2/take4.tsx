// Round two, take 4: "Purple is the new orange". See docs/active/design/2026-11-19-campaign-round2/takes.md.
// One sentence stays on screen the whole film; only its words change, in step with the real app behind it, which
// snaps to each colour's look with that change's AI model named in its own model chip. 30 s, no voice.
//
// TIMING: every change sits on the approved score's grid (take4-cues.json, copied from film_r11_purple.py's
// schedule(): 120 BPM, colours every 2 bars, every bar, every 2 beats, every beat, every eighth, a 2-beat breath,
// the name at 27.0 s). The picture LEADS each music change by 0.15 s (leadS), Destin's pick on "Own everything".
// The music file is the approved one, untouched (public/audio/sb-take4-music.mp3 = round 11 purple-full-music.mp3).
//
// THE APP: every phone picture is a photograph of the real practice app (take4-stills.mjs): its theme engine
// wearing a look in that colour, its own model chip naming the model, its own theme chip naming the colour. Only the
// phone's lower part is shown, large, so the model chip reads; a soft fade hides the cut, nothing inside is changed.
//
// LAYOUT: everything left-aligned on one edge (brand §7.4), sizes in u (short side / 60), inside the safe margins
// (8 % sides; vertical also clears the top 12 % and bottom 20 %).
import React from 'react';
import { AbsoluteFill, Audio, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, DMSANS, EASE_OUT, FPS } from '../brand';
import { Day, Wordmark, useU } from '../kit';
import table from './take4-cues.json';
import table13 from './take4-r13-cues.json';

export type Cue = { at: number; a: string; b: string; look: string; hex: string; model: string; still?: string };
type Table = { leadS: number; end: number; cues: Cue[] };
export const T4_FRAMES = Math.round(table.end * FPS);
// Round 13 (Destin on the 30 s film: "significnatly sped up and shortended"): the same film on a 14 s cut
// (take4-r13-cues.json, music film_r13_purple.py). WHY a prop, not a copy of this file: the "tight" alternative is
// this exact picture cut to its essentials, so one component keeps the two from drifting apart.
export const T4_R13_FRAMES = Math.round(table13.end * FPS);
export type Take4Cut = 'full' | 'r13';
export const CUTS: Record<Take4Cut, { table: Table; audio: string }> = {
  full: { table: table as Table, audio: 'audio/sb-take4-music.mp3' },
  r13: { table: table13 as Table, audio: 'audio/sb-take4-r13-music.mp3' },
};
// WHY the lead: the eye reads a cut a touch before the ear hears the note; 0.15 s is what Destin picked by watching.
export const startFrame = (t: Table, c: Cue) => (c.at === 0 ? 0 : Math.round((c.at - t.leadS) * FPS));
// WHY `still` when given: the 14 s table skips looks, so its index is not the photograph's number (take4-stills.mjs
// numbers them by the 30 s table)
export const stillOf = (cues: Cue[], i: number) =>
  staticFile(`stills/take4/${cues[i].still ?? `${String(i).padStart(2, '0')}-${cues[i].look}.png`}`);

// ---------- colour: which ink reads on each field ----------
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (h: string) => {
  const [r, g, b] = rgb(h).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// WHY 3:1 as the switch: the sentence is 130 px+ heavy type (large text); below 3:1 against white the field is
// light enough that plum reads better (mint, lime, sky, amber, cream, cyan...). Never pure black (brand §5).
export const ink = (hex: string) => (contrast(hex, '#FFFFFF') >= 3 ? '#FFFFFF' : C.plum);
export const tint = (hex: string, t: number) => '#' + rgb(hex).map((v) => Math.round(v + (255 - v) * t).toString(16).padStart(2, '0')).join('');

/** The colour field: the cue's colour, warming a little lighter toward the bottom corner (as the posters' wash) so a
 *  full-screen colour never reads as a flat card. */
const Field: React.FC<{ hex: string }> = ({ hex }) => (
  <AbsoluteFill style={{ background: `radial-gradient(130% 95% at 100% 100%, ${tint(hex, 0.16)} 0%, ${hex} 62%)` }} />
);

/** The real app, its lower part, in a plain phone frame. `left/top/width/bottom` in px; the top edge fades out. */
const Phone: React.FC<{ src: string; left: number; top: number; width: number; bottom: number; dark: boolean }> = ({ src, left, top, width, bottom, dark }) => {
  const u = useU();
  const bez = 0.85 * u;                       // the frame's thickness
  const inner = width - 2 * bez;
  const shotH = inner * (540 / 390);          // the photograph's height at this width (390 x 540 window, take4-stills.mjs)
  const h = bottom - top;
  const fade = `linear-gradient(180deg, transparent 0, #000 ${6 * u}px)`;
  // WHY the masked box reaches `pad` past the phone on the sides and below: a mask clips everything to its box, and
  // the first render showed the phone's shadow cut off in a hard square at the bottom corners.
  const pad = 6 * u;
  return (
    <div style={{ position: 'absolute', left: left - pad, top, width: width + 2 * pad, height: h + pad, WebkitMaskImage: fade, maskImage: fade }}>
      <div style={{ position: 'absolute', left: pad, top: 0, width, height: h }}>
        <div style={{ position: 'absolute', inset: 0, background: '#140B1E', borderRadius: `0 0 ${4.2 * u}px ${4.2 * u}px`,
          boxShadow: `0 ${1.2 * u}px ${4 * u}px rgba(20,11,30,${dark ? 0.45 : 0.28})` }} />
        <div style={{ position: 'absolute', left: bez, right: bez, top: 0, bottom: bez, overflow: 'hidden', borderRadius: `0 0 ${3.4 * u}px ${3.4 * u}px` }}>
          <Img src={src} style={{ position: 'absolute', left: 0, bottom: 0, width: inner, height: shotH, display: 'block' }} />
        </div>
      </div>
    </div>
  );
};

/** One word of the sentence. When it changes on a slower beat (1 s or more since the last change) it settles in with
 *  a short rise; on the quick beats it simply cuts, so the eye can keep up with the count. */
const Word: React.FC<{ children: React.ReactNode; since: number; gap: number; changed: boolean }> = ({ children, since, gap, changed }) => {
  const u = useU();
  const p = changed && gap >= FPS ? interpolate(since, [0, 7], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE_OUT }) : 1;
  return <span style={{ display: 'inline-block', transform: `translateY(${(1 - p) * 0.9 * u}px)`, opacity: 0.35 + 0.65 * p }}>{children}</span>;
};

export const Take4: React.FC<{ cut?: Take4Cut }> = ({ cut = 'full' }) => {
  const { table: T, audio } = CUTS[cut];
  const CUES = T.cues;
  const STARTS = CUES.map((c) => startFrame(T, c));
  const END = Math.round(T.end * FPS);
  const frame = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const u = useU();
  const tall = H > W;
  let i = 0;
  while (i + 1 < CUES.length && frame >= STARTS[i + 1]) i++;
  const cue = CUES[i];
  const prev = CUES[Math.max(0, i - 1)];
  const since = frame - STARTS[i];
  const gap = i === 0 ? FPS * 4 : STARTS[i] - STARTS[i - 1];
  const end = cue.look === 'youcoded';
  const color = end ? C.plum : ink(cue.hex);

  // Geometry. Tall: sentence at the top (below the 12 % line), phone below it, fine print above the bottom 20 %.
  // Wide: sentence in the left column, phone in the right, fine print at the column's foot.
  const size = 7.4 * u;
  const left = tall ? 0.1 * W : 0.08 * W;
  const textTop = tall ? 0.13 * H : 0.5 * H - 1.62 * size;
  const phone = tall
    ? { left: 0.1 * W, width: 0.8 * W, top: 0.365 * H, bottom: 0.765 * H }
    : { left: 0.92 * W - 39 * u, width: 39 * u, top: 0.08 * H, bottom: 0.92 * H };
  const fineY = tall ? 0.79 * H : 0.92 * H - 1.4 * u;
  // A slow, constant drift of the phone (1.2 u over the film): the picture breathes while the words stay put.
  const drift = interpolate(frame, [0, END], [0.6 * u, -0.6 * u]);

  const lineStyle: React.CSSProperties = { fontFamily: DMSANS, fontWeight: 900, fontSize: size, letterSpacing: '-0.05em', lineHeight: 1.04, color, whiteSpace: 'nowrap' };
  return (
    <AbsoluteFill>
      {end ? <Day /> : <Field hex={cue.hex} />}
      {end && <AbsoluteFill style={{ background: 'radial-gradient(120% 90% at 100% 100%, #F1B9DC 0%, #E2C6F2 40%, rgba(251,246,253,0) 82%)' }} />}
      <div style={{ position: 'absolute', left: 0, top: drift, width: W, height: H }}>
        <Phone src={stillOf(CUES, i)} {...phone} dark={!end && ink(cue.hex) === '#FFFFFF'} />
      </div>
      <div style={{ position: 'absolute', left, top: textTop }}>
        <div style={lineStyle}>
          {end
            // WHY the joined youcoded.ai logo as the sentence's first word: the brand's logo treatment for the end
            // line (Wordmark, ai="same"), used alone, so the name and the address are one mark, never side by side.
            ? <Word since={since} gap={gap} changed><span style={{ display: 'inline-block', transform: `translateY(${0.04 * size}px)` }}><Wordmark size={size * 1.02} ai="same" /></span></Word>
            : <Word since={since} gap={gap} changed={cue.a !== prev.a}>{cue.a}</Word>}
          {' is'}
        </div>
        <div style={lineStyle}>the new</div>
        <div style={lineStyle}><Word since={since} gap={gap} changed={cue.b !== prev.b}>{cue.b}.</Word></div>
      </div>
      {/* The take's small print. WHY on screen the whole time: companies' models are named in the picker from frame 0. */}
      <div style={{ position: 'absolute', left, top: fineY, transform: 'translateY(-50%)', fontFamily: DMSANS, fontWeight: 500, fontSize: 1.35 * u,
        color, opacity: 0.78 }}>youcoded is not affiliated with these companies.</div>
      <Audio src={staticFile(audio)} />
    </AbsoluteFill>
  );
};
