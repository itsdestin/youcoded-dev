// Round two, take 4, round-13 alternative B ("bolder"): "Purple is the new orange", 14 s.
// Destin on the 30 s film (round 12): "i think this whole thing can be significnatly sped up and shortended. i also
// think the visuals here can be much more interesting/engaging". Alternative A is the same picture cut down
// (take4.tsx, cut="r13"); this one rethinks the picture on the same 14 s cut and the same music.
//
// THE IDEA: the model name causes the colour. The whole real app sits large in the middle; its own model chip row is
// lifted toward the viewer as a magnified lens (the same photograph's pixels, enlarged, nothing redrawn), so the
// model name is the hero of every change. Each change starts AT that chip: the new colour opens as a circle from the
// model name and sweeps outward through the app and the whole frame together, the app changing look as the edge
// passes. The colour word rolls in like a counter on the beat. Depth: the app is turned slightly away and slowly
// turns to face the viewer while the camera eases in; the lens and the words move at their own speeds (parallax).
//
// SAFETY (Destin's task note): never more than 3 full-frame colour changes a second. The fastest cue rate is every
// beat (2 a second at 120 bpm) and each change is a sweep over 0.3 s, not a cut, so the frame never strobes; speed is
// shown by the motion of the sweep and the rolling words.
//
// TIMING: take4-r13-cues.json (music: scripts/campaign/sound/songbook/src/film_r13_purple.py). Each sweep STARTS
// leadS (0.15 s) before its music change, at the chip, so the model name and the words change 0.15 s ahead of the
// note (Destin's lead) and the colour has filled the frame just after it.
// THE APP: the 26 real photographs from take4-stills.mjs (practice build, never the running app); whole, uncropped.
import React from 'react';
import { AbsoluteFill, Audio, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, DMSANS, EASE_IN_OUT, EASE_OUT, FPS } from '../brand';
import { Day, Wordmark, useU } from '../kit';
import { CUTS, Cue, ink, startFrame, stillOf, tint } from './take4';

const { table: T, audio: AUDIO } = CUTS.r13;
const CUES = T.cues;
const STARTS = CUES.map((c) => startFrame(T, c));
export const T4B_FRAMES = Math.round(T.end * FPS);
const LAST = CUES.length - 1;                         // the youcoded ending
const SHOT_W = 1170, SHOT_H = 1620;                    // the photographs (390 x 540 window at 3x)
// The app's own chip row (model, mode, look) in the photograph, in its pixels: measured on the 26 stills; the widest
// row ("Llama 4 Maverick  ASK  Mint") ends near x 640.
const ROW = { x: 0, y: 1528, w: 668, h: 92 };
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

const inkOf = (i: number) => (i === LAST ? C.plum : ink(CUES[i].hex));
// WHY sweep lengths: 0.3 s on the every-beat changes (half of the 0.5 s gap: the frame is settled for the other half),
// a little slower on the slow changes and the ending, which have time to breathe
const sweepFrames = (i: number) => (i === LAST ? 18 : i > 0 && STARTS[i] - STARTS[i - 1] >= FPS ? 13 : 9);

type Geo = {
  card: { x: number; y: number; w: number; h: number };
  lens: { x: number; y: number; w: number };            // the magnified chip row (top-left, width)
  text: { x: number; y: number; small: number; hero: number; avail: number };
  fine: { x: number; y: number };
};
const geometry = (W: number, H: number, u: number): Geo => {
  if (H > W) {
    // TALL: words at the top (below the 12 % line), the app centred under them, the lens across its foot,
    // the small print just above the bottom 20 %.
    // WHY these sizes (first stills, 2026-11-30): at 0.6 W the lens sat on the small print and below the 80 % line
    const cw = 0.56 * W, ch = cw * SHOT_H / SHOT_W;
    const cy = 0.33 * H;
    const lw = 0.78 * W;
    return {
      card: { x: (W - cw) / 2, y: cy, w: cw, h: ch },
      lens: { x: (W - lw) / 2, y: cy + ch - (lw * ROW.h / ROW.w) * 0.9, w: lw },
      text: { x: 0.1 * W, y: 0.12 * H, small: 4.4 * u, hero: 10 * u, avail: 0.8 * W },
      fine: { x: 0.1 * W, y: 0.795 * H },
    };
  }
  // WIDE: words in the left column, the app on the right (inside the 8 % margins), the lens reaching back toward
  // the words across the app's foot.
  const ch = 0.8 * H, cw = ch * SHOT_W / SHOT_H;
  const cx = 0.9 * W - cw, cy = 0.08 * H;
  const lw = 0.37 * W;
  return {
    card: { x: cx, y: cy, w: cw, h: ch },
    lens: { x: cx - 0.2 * lw, y: cy + ch - (lw * ROW.h / ROW.w) * 0.95, w: lw },
    text: { x: 0.08 * W, y: 0.5 * H - 9.6 * u, small: 4.6 * u, hero: 10.4 * u, avail: cx - 0.2 * lw - 0.08 * W - 2 * u },
    fine: { x: 0.08 * W, y: 0.92 * H - 1.4 * u },
  };
};

/** One complete picture of cue i: its colour field, the whole app wearing that look, and the lens on its chip row. */
const Scene: React.FC<{ i: number; g: Geo; frame: number }> = ({ i, g, frame }) => {
  const u = useU();
  const cue = CUES[i];
  const end = i === LAST;
  const t = frame / T4B_FRAMES;
  // The slow camera: the app turned a little away at the start, square to the viewer by the end; a gentle push in.
  const settle = interpolate(frame, [0, STARTS[LAST] + 20], [0, 1], { ...clamp, easing: EASE_IN_OUT });
  const rx = 7 * (1 - settle), ry = -5 * (1 - settle);
  const scale = 0.97 + 0.05 * t;
  // The lens: a small lift when its own sweep arrives (it is where the change starts), then still. WHY it stays on the
  // ending (first stills): faded out, it ghosted over the app's own chip row for half a second; kept, it ends on the
  // youcoded look and a free model that runs on your own computer.
  const since = frame - STARTS[i];
  const pop = i === 0 ? 1 : interpolate(since, [0, 8], [0.94, 1], { ...clamp, easing: EASE_OUT });
  const lensDrift = interpolate(frame, [0, T4B_FRAMES], [0.8 * u, -0.8 * u]);
  const ls = g.lens.w / ROW.w;                          // photograph px -> frame px for the lens
  const dark = !end && ink(cue.hex) === '#FFFFFF';
  return (
    <AbsoluteFill>
      {end ? <Day /> : <AbsoluteFill style={{ background: `radial-gradient(130% 95% at 100% 100%, ${tint(cue.hex, 0.16)} 0%, ${cue.hex} 62%)` }} />}
      {end && <AbsoluteFill style={{ background: 'radial-gradient(120% 90% at 100% 100%, #F1B9DC 0%, #E2C6F2 40%, rgba(251,246,253,0) 82%)' }} />}
      <AbsoluteFill style={{ perspective: 260 * u }}>
        <div style={{ position: 'absolute', left: g.card.x, top: g.card.y, width: g.card.w, height: g.card.h,
          transform: `rotateX(${rx}deg) rotateY(${ry}deg) scale(${scale})`, transformOrigin: '50% 60%',
          borderRadius: 3.2 * u, background: '#140B1E', padding: 0.7 * u, boxSizing: 'border-box',
          boxShadow: `0 ${2.4 * u}px ${6 * u}px rgba(20,11,30,${dark ? 0.5 : 0.3})` }}>
          <div style={{ width: '100%', height: '100%', borderRadius: 2.6 * u, overflow: 'hidden' }}>
            <Img src={stillOf(CUES, i)} style={{ width: '100%', height: '100%', display: 'block' }} />
          </div>
        </div>
      </AbsoluteFill>
      {/* The lens: the same photograph, its chip row only, enlarged. WHY a crop and not a drawn label: the model name
          the viewer reads is the app's own, in its own chip. */}
      <div style={{ position: 'absolute', left: g.lens.x, top: g.lens.y + lensDrift, width: g.lens.w, height: ROW.h * ls,
        overflow: 'hidden', borderRadius: 2.2 * u, transform: `scale(${pop})`, transformOrigin: '20% 50%',
        boxShadow: `0 ${1.4 * u}px ${4.4 * u}px rgba(20,11,30,${dark ? 0.45 : 0.24}), 0 0 0 ${0.12 * u}px rgba(255,255,255,0.35)` }}>
        <Img src={stillOf(CUES, i)} style={{ position: 'absolute', left: -ROW.x * ls, top: -ROW.y * ls, width: SHOT_W * ls, height: SHOT_H * ls, display: 'block' }} />
      </div>
    </AbsoluteFill>
  );
};

/** A word that rolls in on its change: the old one leaves upward, the new one rises into place (a counter turning). */
const Roll: React.FC<{ now: React.ReactNode; was: React.ReactNode; changed: boolean; since: number; dur: number; size: number; color: string }> =
  ({ now, was, changed, since, dur, size, color }) => {
    const p = changed ? interpolate(since, [0, dur], [0, 1], { ...clamp, easing: EASE_OUT }) : 1;
    const line: React.CSSProperties = { display: 'block', whiteSpace: 'nowrap' };
    return (
      // WHY the padding inside the clip: heavy type's descenders (g, y) and the wordmark's dot would be cut by a
      // tight box
      <span style={{ display: 'inline-block', position: 'relative', overflow: 'hidden', verticalAlign: 'top', padding: `0 0.08em ${0.12 * size}px 0`, color }}>
        {/* WHY the old word gone by 40 % of the roll (first stills): fading over the whole roll, its lower half
            hung behind the line above as a grey smear */}
        {p < 0.4 && <span style={{ ...line, position: 'absolute', left: 0, top: 0, transform: `translateY(${-p * 0.7 * size}px)`, opacity: 1 - p / 0.4 }}>{was}</span>}
        <span style={{ ...line, transform: `translateY(${(1 - p) * 0.7 * size}px)`, opacity: Math.min(1, 1.6 * p) }}>{now}</span>
      </span>
    );
  };

export const Take4B: React.FC = () => {
  const frame = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const u = useU();
  const g = geometry(W, H, u);
  let i = 0;
  while (i + 1 < CUES.length && frame >= STARTS[i + 1]) i++;
  // WHY + 1 (measured on the first render): at since = 0 the circle had no size, so the change first showed one frame
  // later, 0.10 s before the note instead of Destin's 0.13-0.15 s; counting the cue frame as the first step of the
  // sweep and the roll puts the first visible change on the cue frame
  const since = frame - STARTS[i] + 1;
  const dur = sweepFrames(i);
  const p = i === 0 ? 1 : interpolate(since, [0, dur], [0, 1], { ...clamp, easing: EASE_OUT });
  // The sweep: cue i opens as a circle from the lens's model chip over cue i-1, out to the farthest corner.
  const ox = g.lens.x + 0.16 * g.lens.w, oy = g.lens.y + (ROW.h * g.lens.w / ROW.w) / 2;
  const far = Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => Math.hypot(x - ox, y - oy)));
  const r = p * (far + 4 * u);
  const cue = CUES[i], prev = CUES[Math.max(0, i - 1)];
  const rollDur = Math.min(8, dur);
  // Hero size: one size for every colour word; "everything." is the only long one and is fitted to the column
  // (DM Sans 900 at -0.05em averages about 0.56 em a character).
  const heroFor = (w: string) => Math.min(g.text.hero, g.text.avail / (w.length * 0.56));
  const small: React.CSSProperties = { fontFamily: DMSANS, fontWeight: 900, fontSize: g.text.small, letterSpacing: '-0.045em', lineHeight: 1.08, whiteSpace: 'nowrap' };
  const textDrift = interpolate(frame, [0, T4B_FRAMES], [0.3 * u, -0.3 * u]);
  // `light`: the ink is white (a dark field), so the wordmark takes its night colours while the edge has not passed
  const word = (c: Cue, k: 'a' | 'b', light = false) => (c.look === 'youcoded' && k === 'a'
    // WHY the joined youcoded.ai logo as the first word (as the 30 s film): the brand's end-line treatment.
    // WHY -0.03 (review, 2026-11-30): at +0.06 the logo's baseline sat 7-8 px BELOW " is" on the 3 s end card
    // (measured on the rendered frames, tall and wide); the Roll box is top-aligned, so the Outfit logo needs a
    // small lift, not a drop, to share the DM Sans baseline
    ? <span style={{ display: 'inline-block', transform: `translateY(${-0.03 * g.text.small}px)` }}><Wordmark size={g.text.small * 1.04} ai="same" dark={light} /></span>
    : <>{c[k]}{k === 'b' ? '.' : ''}</>);
  const hero = heroFor(cue.b + '.');
  return (
    <AbsoluteFill>
      {i > 0 && <Scene i={i - 1} g={g} frame={frame} />}
      <AbsoluteFill style={{ clipPath: p >= 1 ? undefined : `circle(${r}px at ${ox}px ${oy}px)` }}>
        <Scene i={i} g={g} frame={frame} />
      </AbsoluteFill>
      {/* The words, in the ink of the colour behind them. WHY two copies masked by the sweep's circle (first stills):
          a cross-fade between white and plum passed through a muddy grey; this way the ink changes exactly where the
          new colour's edge passes, the same moment the field behind the letters changes. The words themselves roll
          at the cue (0.15 s before the note), not when the edge reaches them. */}
      {(p >= 1 ? [true] : [false, true]).map((inside) => {
        const color = inkOf(inside ? i : Math.max(0, i - 1));
        const mask = p >= 1 ? undefined
          : `radial-gradient(circle ${r}px at ${ox}px ${oy}px, ${inside ? '#000' : 'transparent'} ${r}px, ${inside ? 'transparent' : '#000'} ${r}px)`;
        return (
          <AbsoluteFill key={String(inside)} style={{ WebkitMaskImage: mask, maskImage: mask }}>
            <div style={{ position: 'absolute', left: g.text.x, top: g.text.y + textDrift }}>
              <div style={{ ...small, color }}>
                <Roll now={word(cue, 'a', color === '#FFFFFF')} was={word(prev, 'a', color === '#FFFFFF')} changed={i > 0 && cue.a !== prev.a} since={since} dur={rollDur} size={g.text.small} color={color} />
                {' is'}
              </div>
              <div style={{ ...small, color }}>the new</div>
              <div style={{ ...small, color, fontSize: hero, letterSpacing: '-0.055em', lineHeight: 1.0, marginTop: 0.1 * g.text.small }}>
                <Roll now={word(cue, 'b')} was={word(prev, 'b')} changed={i > 0 && cue.b !== prev.b} since={since} dur={rollDur} size={hero} color={color} />
              </div>
            </div>
            {/* The take's small print. WHY on screen the whole time: companies' models are named from the first frame. */}
            <div style={{ position: 'absolute', left: g.fine.x, top: g.fine.y, transform: 'translateY(-50%)', fontFamily: DMSANS, fontWeight: 500,
              fontSize: 1.35 * u, color, opacity: 0.8, whiteSpace: 'nowrap' }}>youcoded is not affiliated with these companies.</div>
          </AbsoluteFill>
        );
      })}
      <Audio src={staticFile(AUDIO)} />
    </AbsoluteFill>
  );
};
