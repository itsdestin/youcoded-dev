// Round 14, take 4 "Purple is the new orange": what the three new pictures share (take4v1/v2/v3.tsx).
// Destin, films-13 deck PURPLE-1: "create 3 unique variants of this add that approach the styling/design in more
// interesting/unique ways ... ways that we can make this message feel more impactful/sticky". Brief:
// ~/Documents/youcoded-campaign/round14/films/purple-brief.md.
// WHY one shared file: the three films differ in their IDEA (a wheel, a camera pull-back, three apps becoming one);
// the cue table, the colour inks, the rolling words and the small print are the same, so they cannot drift.
import React from 'react';
import { AbsoluteFill, interpolate, staticFile } from 'remotion';
import { C, DMSANS, EASE_OUT, FPS } from '../brand';
import { Day, Wordmark } from '../kit';
import { ink, tint } from './take4';
import table from './take4-r14-cues.json';

export type Cue = { at: number; a: string; b: string; look: string; hex: string; model: string; still: string };
export type Variant = 'v1' | 'v2' | 'v3';
export const LEAD_S = table.leadS;
export const cuesOf = (v: Variant) => (table[v].cues as Cue[]);
export const framesOf = (v: Variant) => Math.round(table[v].end * FPS);
export const audioOf = (v: Variant) => staticFile(`audio/sb-take4-r14-${v}-music.mp3`);
// WHY the lead: the eye reads a change a touch before the ear hears its note (Destin's pick: music ~0.15 s after).
// Math.round of x.5 frames rounds up, so the picture lands 4 frames (0.133 s) ahead: inside his 0.13-0.15 s.
export const startOf = (c: Cue) => (c.at === 0 ? 0 : Math.round((c.at - LEAD_S) * FPS));
export const photo = (c: Cue) => staticFile(`stills/take4/${c.still}`);
export const SHOT_W = 1170, SHOT_H = 1620;           // the photographs: a 390 x 540 phone window at 3x
// The app's own chip row (model, mode, look) in each photograph, measured on the 26 stills (take4b.tsx)
export const ROW = { x: 0, y: 1528, w: 668, h: 92 };
export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** Index of the cue showing at `frame` (-1 before the first, for v3's opening bar of words alone). */
export const cueAt = (cues: Cue[], frame: number) => {
  let i = -1;
  while (i + 1 < cues.length && frame >= startOf(cues[i + 1])) i++;
  return i;
};
export const isEnd = (c?: Cue) => c?.look === 'youcoded';
export const inkFor = (c?: Cue) => (!c || isEnd(c) ? C.plum : ink(c.hex));
export { ink, tint };

/** A colour field: the cue's colour, warming slightly toward the bottom corner (as the posters' wash), so a full
 *  screen of colour never reads as a flat card. The ending is the brand's lavender with its pink-purple warmth. */
export const Field: React.FC<{ c?: Cue; opacity?: number }> = ({ c, opacity = 1 }) => (
  !c || isEnd(c)
    ? <AbsoluteFill style={{ opacity }}><Day /><AbsoluteFill style={{ background: 'radial-gradient(120% 90% at 100% 100%, #F1B9DC 0%, #E2C6F2 40%, rgba(251,246,253,0) 82%)' }} /></AbsoluteFill>
    : <AbsoluteFill style={{ opacity, background: `radial-gradient(130% 95% at 100% 100%, ${tint(c.hex, 0.16)} 0%, ${c.hex} 62%)` }} />
);

/** One word of the sentence as a reel: on a change the old word leaves upward and the new one rises in, seen
 *  through the word's own slot (a soft-edged window), like one reel of a counter turning. */
export const Reel: React.FC<{ now: React.ReactNode; was: React.ReactNode; changed: boolean; since: number; dur: number; size: number; align?: 'left' | 'center' }> =
  ({ now, was, changed, since, dur, size, align = 'left' }) => {
    const p = changed ? interpolate(since, [0, dur], [0, 1], { ...clamp, easing: EASE_OUT }) : 1;
    const line: React.CSSProperties = { display: 'block', whiteSpace: 'nowrap', textAlign: align };
    // WHY a soft mask, not overflow:hidden: a hard clip cuts heavy type's descenders mid-roll and reads as a glitch
    const mask = 'linear-gradient(180deg, transparent 0%, #000 14%, #000 86%, transparent 100%)';
    return (
      <span style={{ display: 'inline-block', position: 'relative', verticalAlign: 'top', padding: `${0.1 * size}px 0.06em ${0.16 * size}px`,
        margin: `${-0.1 * size}px -0.06em ${-0.16 * size}px`, WebkitMaskImage: p < 1 ? mask : undefined, maskImage: p < 1 ? mask : undefined }}>
        {p < 0.45 && <span style={{ ...line, position: 'absolute', left: '0.06em', right: '0.06em', top: 0.1 * size, transform: `translateY(${-p * 0.8 * size}px)`, opacity: 1 - p / 0.45 }}>{was}</span>}
        <span style={{ ...line, transform: `translateY(${(1 - p) * 0.8 * size}px)`, opacity: Math.min(1, 1.5 * p) }}>{now}</span>
      </span>
    );
  };

/** The first word: a colour name, or the joined youcoded.ai logo on the ending (the brand's end-line treatment:
 *  name and address as ONE mark, never side by side). `size` is the line's font size. */
export const FirstWord: React.FC<{ c: Cue; size: number; light?: boolean }> = ({ c, size, light }) => (
  isEnd(c)
    // WHY -0.03: the Outfit logo sits a little low against DM Sans heavy type (measured on round 13's end card)
    ? <span style={{ display: 'inline-block', transform: `translateY(${-0.03 * size}px)` }}><Wordmark size={size * 1.04} ai="same" dark={light} /></span>
    : <>{c.a}</>
);

/** The take's small print. WHY whenever a model is on screen: other companies' models are named in the app's chip. */
export const Fine: React.FC<{ x: number; y: number; size: number; color: string; align?: 'left' | 'center'; opacity?: number }> = ({ x, y, size, color, align = 'left', opacity = 1 }) => (
  <div style={{ position: 'absolute', left: align === 'center' ? 0 : x, right: align === 'center' ? 0 : undefined, top: y, transform: 'translateY(-50%)',
    textAlign: align, fontFamily: DMSANS, fontWeight: 500, fontSize: size, color, opacity: 0.8 * opacity, whiteSpace: 'nowrap' }}>
    youcoded is not affiliated with these companies.
  </div>
);

export const HEAVY: React.CSSProperties = { fontFamily: DMSANS, fontWeight: 900, letterSpacing: '-0.05em', lineHeight: 1.04, whiteSpace: 'nowrap' };
