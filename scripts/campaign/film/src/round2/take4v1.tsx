// Round 14, take 4, variant 1: "the wheel". 12 s. Music: songbook src/film_r14_purple.py, cut "v1".
// THE IDEA (Destin's first words on this ad, 2026-11-20: "a scroll-wheel of sorts through a list of supported major
// model lines"): a wheel of real youcoded apps, each wearing a different colour with a different company's AI model
// in its own model chip. Every change turns the wheel one notch, like a slot-machine reel, and the whole frame takes
// the colour of the app that comes to the front; the sentence's words turn with it like reels. It speeds up, then
// lands on youcoded purple: "youcoded.ai is the new everything." The thing to remember: the wheel stops on us.
// Tall: the wheel turns about an upright axis, its neighbours peeking in at the left and right edges, the words
// centred above. Wide: it turns about a level axis (a reel), neighbours peeking at the top and bottom, words left.
// THE APP: the real photographs from take4-stills.mjs (practice build, never the running app), each whole; the
// front one is never covered. Neighbours further round the wheel sit behind it in depth, as on a real wheel.
import React from 'react';
import { AbsoluteFill, Audio, Img, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { EASE_IN_OUT, EASE_OUT } from '../brand';
import { useU } from '../kit';
import { Fine, FirstWord, Field, HEAVY, Reel, SHOT_H, SHOT_W, audioOf, clamp, cueAt, cuesOf, framesOf, inkFor, photo, startOf } from './take4-r14';

const CUES = cuesOf('v1');
export const T4V1_FRAMES = framesOf('v1');
const STARTS = CUES.map(startOf);
const N = CUES.length;                       // 12 apps on the wheel: one notch per change, 30 degrees each
const STEP = 360 / N;
const LAST = N - 1;
// WHY these turn lengths: on the every-beat changes (15 frames apart) the wheel turns for 11 of them, so the
// speed-up reads as a wheel spinning faster, never as a jump; the landing turn is slower, a wheel coming to rest
const turnFrames = (i: number) => (i === LAST ? 22 : i > 0 && STARTS[i] - STARTS[i - 1] >= 30 ? 14 : 11);

export const Take4V1: React.FC = () => {
  const frame = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const u = useU();
  const tall = H > W;
  const i = Math.max(0, cueAt(CUES, frame));
  const cue = CUES[i], prev = CUES[Math.max(0, i - 1)];
  const since = frame - STARTS[i] + 1;       // WHY +1: the change shows ON the cue frame (as take4b.tsx)
  const p = i === 0 ? 1 : interpolate(since, [0, turnFrames(i)], [0, 1], { ...clamp, easing: i === LAST ? EASE_IN_OUT : EASE_OUT });
  const pos = (i - 1) + p;                   // the wheel's position, in notches
  // The field follows the front app. WHY a short cross-fade (5 frames) and not a cut: at every beat a hard cut
  // between full-screen colours reads as flashing; the fade keeps each change soft while still on the beat.
  const fieldP = i === 0 ? 1 : interpolate(since, [0, 5], [0, 1], clamp);

  // Geometry (u = short side / 60; brand margins: 8 % sides, tall also clears the top 12 % and bottom 20 %).
  // WHY 0.53 W (render 2 at 0.56 W): the app's top edge ran into the colour word's descenders (type over the app)
  const cw = tall ? 0.53 * W : 0.76 * H * SHOT_W / SHOT_H;
  const ch = cw * SHOT_H / SHOT_W;
  const cx = tall ? W / 2 : 0.9 * W - cw / 2;
  const cy = tall ? 0.765 * H - ch / 2 : H / 2;
  // WHY a tight wheel (R ~1.15 card sizes) seen close (perspective 2.4 R): the first stills, with a wide wheel seen
  // from far, read as three flat phones in a row, i.e. still "a sentence beside a phone". Tight and close, the
  // neighbours visibly turn away and tuck BEHIND the front app (which stays whole), so it reads as one wheel.
  const R = 1.15 * (tall ? cw : ch);
  const persp = 2.4 * R;
  // neighbours leave once the wheel is at rest. WHY after the landing turn (first try faded them during it): a
  // half-faded card turning across the front read as a ghost laid over the youcoded app
  const settleOut = interpolate(frame, [STARTS[LAST] + turnFrames(LAST), STARTS[LAST] + turnFrames(LAST) + 18], [1, 0], clamp);

  const cards = CUES.map((c, k) => {
    // the card's angle from the front, in degrees, wrapped to -180..180
    let a = (k - pos) * STEP;
    a = ((a + 540) % 360) - 180;
    if (Math.abs(a) > 95) return null;       // the far side of the wheel is never in frame
    const rad = (a * Math.PI) / 180;
    const off = R * Math.sin(rad), depth = R * (1 - Math.cos(rad));
    const s = persp / (persp + depth);
    const front = Math.abs(a) < 0.5;
    const op = front || k === LAST ? 1 : settleOut;
    const t = tall
      ? `translate(${off * s}px, 0) perspective(${persp}px) rotateY(${a}deg) scale(${s})`
      : `translate(0, ${off * s}px) perspective(${persp}px) rotateX(${-a}deg) scale(${s})`;
    return { k, z: -depth, el: (
      <div key={k} style={{ position: 'absolute', left: cx - cw / 2, top: cy - ch / 2, width: cw, height: ch, transform: t, opacity: op,
        borderRadius: 2.6 * u, overflow: 'hidden', backfaceVisibility: 'hidden',
        boxShadow: `0 ${1.6 * u}px ${4.5 * u}px rgba(20,11,30,0.32), 0 0 0 ${0.6 * u}px #140B1E` }}>
        <Img src={photo(c)} style={{ width: '100%', height: '100%', display: 'block' }} />
      </div>) };
  }).filter(Boolean) as { k: number; z: number; el: React.ReactElement }[];
  cards.sort((a, b) => a.z - b.z);           // far cards first, the front app last (on top)

  const color = inkFor(cue);
  const light = color === '#FFFFFF';
  // Type: tall centred above the wheel; wide left-aligned in the column left of it.
  const small = tall ? 5.2 * u : 6 * u;
  const avail = tall ? 0.84 * W : cx - cw / 2 - 0.08 * W - 4 * u;
  const heroFor = (w: string) => Math.min((tall ? 9 : 10) * u, avail / (w.length * 0.56));
  const hero = heroFor(cue.b + '.');
  const textTop = tall ? 0.12 * H : H / 2 - (2 * small * 1.04 + hero) / 2 - 1 * u;
  const align = tall ? 'center' as const : 'left' as const;
  const rollDur = Math.min(9, turnFrames(i));
  const line = (fs: number): React.CSSProperties => ({ ...HEAVY, fontSize: fs, color, textAlign: align });
  return (
    <AbsoluteFill>
      <Field c={prev} />
      <Field c={cue} opacity={fieldP} />
      {cards.map((c) => c.el)}
      <div style={{ position: 'absolute', left: tall ? 0 : 0.08 * W, right: tall ? 0 : undefined, top: textTop }}>
        <div style={line(small)}>
          <Reel now={<FirstWord c={cue} size={small} light={light} />} was={<FirstWord c={prev} size={small} light={light} />}
            changed={i > 0 && cue.a !== prev.a} since={since} dur={rollDur} size={small} align={align} />{' is'}
        </div>
        {/* WHY two lines: "youcoded.ai is the new" on one line is wider than the tall frame's safe width */}
        <div style={line(small)}>the new</div>
        <div style={{ ...line(hero), letterSpacing: '-0.055em', lineHeight: 1.0, marginTop: 0.15 * small }}>
          <Reel now={<>{cue.b}.</>} was={<>{prev.b}.</>} changed={i > 0 && cue.b !== prev.b} since={since} dur={rollDur} size={hero} align={align} />
        </div>
      </div>
      <Fine x={0.08 * W} y={tall ? 0.785 * H : 0.92 * H - 0.7 * u} size={1.35 * u} color={color} align={tall ? 'center' : 'left'} />
      <Audio src={audioOf('v1')} />
    </AbsoluteFill>
  );
};
