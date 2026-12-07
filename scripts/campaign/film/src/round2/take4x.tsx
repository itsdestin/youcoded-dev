// Round 16, take 4 rebuilt from scratch: "purple is the new orange". About 17.6 s. Music: songbook
// src/film_r16_purple.py (120 bpm, bar = 2 s). Cue table: take4x-cues.json (shared with the camera).
//
// WHY A REBUILD (Destin, 2026-12-07: "completely rebuild it ... ensure it actually makes more sense and people will
// find it more interesting/compelling with the animations better conveying the actual message"). Watched as a
// stranger, the earlier cuts never told the viewer the code the joke rests on: that orange means Claude, green
// ChatGPT, blue Gemini. The only clue was a model name about 20 px tall in the app's picker. Then the sentence became
// "mint is the new gold", "navy is the new coral": colour pairs that mean nothing, and the app behind them only
// changed its tint, so the film read as a paint-swatch reel. Turning the app ORANGE also said the opposite of the
// point: it made youcoded look like a copy of the Claude app instead of the one place you use Claude AND the others.
//
// THE ONE MESSAGE: you don't have to pick one company's AI; youcoded runs Claude, ChatGPT, Gemini and the rest in
// one app (and even its purple is yours to change).
//
// THE IDEA, as one image to remember: AI companies as paint chips. The film teaches the code first (each chip names
// its colour AND its AI), then a purple "youcoded" chip lands on the fan and OPENS INTO THE REAL APP. From then on
// the app stays purple and each rival colour drops in under it as a small chip, right below the app's own model
// picker, while the picker really changes to that company's model: orange is now just a choice inside purple. The
// chips pile up in a row (they are collected, not swapped), then flick past faster than you can read, and the
// sentence lands on "everything". The last beat turns the joke on itself: "even purple is optional", and the same
// app wears four real community themes.
// THE APP: real photographs of the practice build (take4-stills.mjs --cues take4x-cues.json), each shown whole and
// never covered: the chips sit OUTSIDE the window, below it. Nothing of the app is drawn.
import React from 'react';
import { AbsoluteFill, Audio, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, DMSANS, EASE_IN, EASE_IN_OUT, EASE_OUT, FPS, GRADIENT } from '../brand';
import { Day, Icon, Wordmark, useU } from '../kit';
import table from './take4x-cues.json';

type Cue = { at: number; role: string; word?: string; ai?: string; hex?: string; look: string; model: string; still: string; theme?: string };
const CUES = table.cues as Cue[];
const LEAD = table.leadS;
export const T4X_FRAMES = Math.round(table.end * FPS);
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

// WHY every picture time goes through `pf`: the eye should see a change ~0.13 s before the ear hears its note
// (Destin's pick on "Own everything"); music times stay the score's own grid, the picture is moved 4 frames earlier.
const pf = (t: number) => (t <= 0 ? 0 : Math.round((t - LEAD) * FPS));
const rampT = (frame: number, t0: number, dur: number, easing = EASE_OUT) =>
  interpolate(frame, [pf(t0), pf(t0) + dur * FPS], [0, 1], { ...clamp, easing });

// ---------- the music-time plan (bars of 2 s) ----------
// bar 1  0.0  "pick one."      three paint chips land on beats 2-4 (0.5, 1.0, 1.5): the three notes of you-co-ded
// bar 2  2.0  "or don't."      the purple youcoded chip lands on top; 3.0 it opens into the real app
// bar 3  4.0  "purple is the new orange."  Claude's chip drops in under the picker (the picker shows Sonnet 4.6)
//        5.5  "... green."     ChatGPT (GPT 5.1)
// bar 4  7.0  "... blue."      Gemini (Gemini 3 Pro)
// bar 5  8.5  six more AI families, one every eighth note (too fast to read on purpose: there are many)
// bar 6 10.0  "purple is the new everything."
// bar 7 12.0  "even purple is optional."  the same app in four real community themes, one per beat
// bar 8 14.0  the end card; the logo's tune lands at 15.0; held to 17.6
const T = { fan: [0.5, 1.0, 1.5], youcoded: 2.0, open: 3.0, three: 4.0, all: 10.0, looks: 12.0, end: 14.0 };
const FAN = [
  { word: 'orange', ai: 'Claude', hex: '#D97745' },
  { word: 'green', ai: 'ChatGPT', hex: '#2E9A6E' },
  { word: 'blue', ai: 'Gemini', hex: '#3D74E0' },
];
const SHOT_W = 1170, SHOT_H = 1620;
// The app's own model chip in every photograph (measured on x-claude.png: x 24-276, y 1540-1610 of 1170 x 1620)
const PICKER_CX = 150 / SHOT_W;

const cueIndexAt = (frame: number) => {
  let i = -1;
  while (i + 1 < CUES.length && frame >= pf(CUES[i + 1].at)) i++;
  return i;
};

// ---------- pieces ----------
/** A paint chip: a block of colour over a white label strip that names the colour and the AI it stands for. */
const Chip: React.FC<{ w: number; hex: string; title: React.ReactNode; sub: string; u: number; labelOpacity?: number }> = ({ w, hex, title, sub, u, labelOpacity = 1 }) => {
  const h = (w * SHOT_H) / SHOT_W;
  // WHY a deeper strip than a real paint chip: the colour word under the AI's name is what teaches the viewer the
  // code the whole joke rests on (orange = Claude), so it must read at phone size
  const strip = h * 0.3;
  return (
    <div style={{ width: w, height: h, borderRadius: 0.045 * w, overflow: 'hidden', background: '#FFFFFF',
      boxShadow: `0 ${0.8 * u}px ${2.6 * u}px rgba(33,21,44,0.18), 0 0 0 1px rgba(33,21,44,0.06)` }}>
      <div style={{ height: h - strip, background: hex }} />
      <div style={{ height: strip, padding: `0 ${0.085 * w}px`, display: 'flex', flexDirection: 'column', justifyContent: 'center', opacity: labelOpacity }}>
        <div style={{ fontFamily: DMSANS, fontWeight: 900, fontSize: 0.16 * w, letterSpacing: '-0.04em', color: C.plum, lineHeight: 1.05, whiteSpace: 'nowrap' }}>{title}</div>
        <div style={{ fontFamily: DMSANS, fontWeight: 500, fontSize: 0.1 * w, color: C.plum2, marginTop: 0.01 * w, whiteSpace: 'nowrap' }}>{sub}</div>
      </div>
    </div>
  );
};

/** A small chip under the app: a swatch and the AI's name. */
const Tag: React.FC<{ w: number; h: number; hex: string; name: string; active: number; nameOpacity?: number }> = ({ w, h, hex, name, active, nameOpacity = 1 }) => (
  <div style={{ width: w, height: h, borderRadius: 0.22 * h, background: '#FFFFFF', display: 'flex', alignItems: 'center', overflow: 'hidden',
    boxShadow: `0 ${0.08 * h}px ${0.3 * h}px rgba(33,21,44,${0.1 + 0.08 * active}), 0 0 0 ${0.03 * h}px ${active > 0.5 ? hex : 'rgba(33,21,44,0.08)'}` }}>
    <div style={{ width: h, height: h, background: hex, flex: 'none' }} />
    <div style={{ fontFamily: DMSANS, fontWeight: 800, fontSize: 0.46 * h, letterSpacing: '-0.03em', color: C.plum, paddingLeft: 0.26 * h, whiteSpace: 'nowrap', opacity: nameOpacity }}>{name}</div>
  </div>
);

/** One word that rolls when it changes: the old one leaves upward, the new one rises in. */
const Roll: React.FC<{ now: React.ReactNode; was: React.ReactNode | null; p: number; size: number }> = ({ now, was, p, size }) => {
  const mask = 'linear-gradient(180deg, transparent 0%, #000 16%, #000 84%, transparent 100%)';
  const rolling = was != null && p < 1;
  return (
    <span style={{ display: 'inline-block', position: 'relative', verticalAlign: 'top', padding: `${0.12 * size}px 0.08em ${0.2 * size}px`,
      margin: `${-0.12 * size}px -0.08em ${-0.2 * size}px`, WebkitMaskImage: rolling ? mask : undefined, maskImage: rolling ? mask : undefined }}>
      {rolling && p < 0.5 && (
        <span style={{ position: 'absolute', left: '0.08em', top: 0.12 * size, whiteSpace: 'nowrap', transform: `translateY(${-p * 0.9 * size}px)`, opacity: 1 - p * 2 }}>{was}</span>
      )}
      <span style={{ display: 'inline-block', whiteSpace: 'nowrap', transform: `translateY(${rolling ? (1 - p) * 0.9 * size : 0}px)`, opacity: rolling ? Math.min(1, p * 1.6) : 1 }}>{now}</span>
    </span>
  );
};

const ink = (hex: string) => hex;
const PURPLE: React.CSSProperties = { color: C.purple };
const GRAD: React.CSSProperties = { background: GRADIENT, WebkitBackgroundClip: 'text', backgroundClip: 'text', WebkitTextFillColor: 'transparent', paddingRight: '0.04em' };

export const Take4X: React.FC<{ music?: boolean }> = ({ music = true }) => {
  const frame = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const u = useU();
  const tall = H > W;

  // ---------- geometry (u = short side / 60; margins 8 %; tall also clears the top 12 % and bottom 20 %) ----------
  // WHY wide 5.8 u (second render): at 7.4 u "purple is the new" ran into the app
  const size = tall ? 6.6 * u : 5.8 * u;                       // headline
  const appW = tall ? 0.55 * W : 0.74 * H * (SHOT_W / SHOT_H);
  const appH = (appW * SHOT_H) / SHOT_W;
  const appX = tall ? (W - appW) / 2 : 0.63 * W;
  const appY = tall ? 0.278 * H : 0.08 * H;
  const tagH = tall ? 4.4 * u : 4.2 * u;
  const tagW = tall ? 15.2 * u : 14.4 * u;
  const tagGap = 0.9 * u;
  const tagY = appY + appH + 1.2 * u;
  const headX = tall ? W / 2 : 0.08 * W;
  const headTop = tall ? 0.128 * H : 0.33 * H;
  const fanCX = appX + appW / 2, fanCY = appY + appH * 0.5;
  // WHY 0.5 and a 0.36 spread (second render): at 0.56 / 0.42 the fanned chips reached the frame's edge
  const chipW = appW * 0.5;
  const safeRight = tall ? 0.92 * W : 0.92 * W;

  const i = cueIndexAt(frame);
  const cue = i >= 0 ? CUES[i] : undefined;

  // ---------- the opening fan ----------
  const opened = rampT(frame, T.open, 0.75, EASE_IN_OUT);          // the purple chip becoming the app
  const fanOut = rampT(frame, T.open, 0.55, EASE_IN);              // the three chips tuck behind it
  const fan = FAN.map((c, k) => {
    const p = rampT(frame, T.fan[k], 0.6);
    const angle = (k - 1) * 15 * (1 - fanOut);
    const lift = (1 - p) * 0.35 * H;
    const x = fanCX + (k - 1) * chipW * 0.36 * (1 - fanOut);
    return { ...c, p, angle: angle + (1 - p) * (k - 1) * 10, lift, x, scale: 1 - 0.12 * fanOut };
  });
  const yc = rampT(frame, T.youcoded, 0.55);
  // The purple chip's box grows into the app's box (same shape: the chip is drawn in the app's proportions)
  const pw = chipW + (appW - chipW) * opened;
  const ph = (pw * SHOT_H) / SHOT_W;
  const pcx = fanCX, pcy = fanCY + (1 - yc) * 0.3 * H;

  // ---------- which photograph ----------
  const still = cue ? cue.still : 'x-open.png';
  const prevStill = i > 0 ? CUES[i - 1].still : still;
  const isLook = cue?.role === 'look';
  const lookP = isLook ? interpolate(frame, [pf(cue!.at), pf(cue!.at) + 3], [0, 1], clamp) : 1;   // a 3-frame dissolve between themes
  const appVisible = frame >= pf(T.open);
  const appIn = interpolate(opened, [0.35, 0.9], [0, 1], clamp);
  // WHY the app leaves in 0.4 s and the end card waits for it (first render): the icon arrived on top of the leaving app
  const endP = rampT(frame, T.end, 0.4, EASE_IN);

  // ---------- the chip row under the app (newest under the picker, older ones pushed right) ----------
  const collected = CUES.filter((c) => c.ai && frame >= pf(c.at));
  const rowOut = rampT(frame, T.looks, 0.4, EASE_IN);
  const n = collected.length;
  const newest = n ? collected[n - 1] : undefined;
  const pushP = newest ? rampT(frame, newest.at, newest.role === 'spin' ? 0.18 : 0.45) : 1;
  // WHY the palette (second render): on "everything." the row was just one more name. Now every chip collected so
  // far folds into one strip of swatches, oldest first, the width of the app: the whole palette, in one app.
  const allP = rampT(frame, T.all, 0.55, EASE_IN_OUT);
  // WHY fade the row and pop the swatches (third render): sliding nine named chips into the strip piled them up for a
  // quarter second; the row now leaves in 0.15 s while the swatches arrive one after another, left to right
  const rowGone = rampT(frame, T.all, 0.15, EASE_IN);
  const swGap = 0.6 * u;
  const sw = n ? Math.min(tagH, (appW - (n - 1) * swGap) / n) : tagH;

  // ---------- headline ----------
  type Head = { key: string; lines: React.ReactNode[]; roll?: { now: React.ReactNode; was: React.ReactNode | null; p: number } };
  const wordOf = (c?: Cue): React.ReactNode =>
    !c || !c.word ? null
      : c.role === 'all' ? <span style={GRAD}>everything.</span>
      : <span style={{ color: ink(c.hex!) }}>{c.word}.</span>;
  let head: Head;
  if (frame < pf(T.youcoded)) head = { key: 'pick', lines: ['pick one.'] };
  else if (frame < pf(T.three)) head = { key: 'dont', lines: ["or don't."] };
  else if (frame < pf(T.looks)) {
    const was = i > 0 && CUES[i - 1].word ? wordOf(CUES[i - 1]) : null;
    const dur = cue?.role === 'spin' ? 0.16 : 0.4;
    head = { key: 'new', lines: [<><span style={PURPLE}>purple</span> is the new</>], roll: { now: wordOf(cue), was, p: rampT(frame, cue!.at, dur) } };
  } else head = { key: 'opt', lines: [<>even <span style={PURPLE}>purple</span></>, 'is optional.'] };
  const headStart = head.key === 'pick' ? 0 : head.key === 'dont' ? T.youcoded : head.key === 'new' ? T.three : T.looks;
  const headIn = head.key === 'pick' ? interpolate(frame, [3, 3 + 0.5 * FPS], [0, 1], { ...clamp, easing: EASE_OUT }) : rampT(frame, headStart, 0.45);
  // WHY a short exit before each change (fourth render): the old line vanished on the cut frame and the new one faded
  // in from nothing, so every change flashed an empty headline; now the old line is gone exactly as the new one starts
  const headNext = head.key === 'pick' ? T.youcoded : head.key === 'dont' ? T.three : head.key === 'new' ? T.looks : T.end;
  const headOut = head.key === 'opt' ? rampT(frame, T.end, 0.4, EASE_IN) : rampT(frame, headNext - 0.2, 0.2, EASE_IN);

  const fine = Math.min(interpolate(frame, [pf(0.5), pf(0.5) + 12], [0, 1], clamp), 1 - rowOut);

  return (
    <AbsoluteFill style={{ background: C.lavender }}>
      {music && <Audio src={staticFile('audio/sb-take4x-music.mp3')} />}
      <Day />
      {/* WHY a faint warm corner: the brand's colour field, so the lavender never reads as flat grey */}
      <AbsoluteFill style={{ background: 'radial-gradient(110% 70% at 100% 100%, rgba(241,185,220,0.55) 0%, rgba(226,198,242,0.35) 45%, rgba(251,246,253,0) 80%)' }} />

      {/* the headline */}
      <div style={{ position: 'absolute', left: tall ? 0 : headX, right: tall ? 0 : undefined, top: headTop, textAlign: tall ? 'center' : 'left',
        fontFamily: DMSANS, fontWeight: 900, fontSize: size, letterSpacing: '-0.05em', lineHeight: 1.02, color: C.plum,
        opacity: headIn * (1 - headOut), transform: `translateY(${(1 - headIn) * 1.4 * u}px)` }}>
        {head.lines.map((l, k) => <div key={head.key + k} style={{ whiteSpace: 'nowrap' }}>{l}</div>)}
        {head.roll && <div style={{ whiteSpace: 'nowrap' }}><Roll now={head.roll.now} was={head.roll.was} p={head.roll.p} size={size} /></div>}
      </div>

      {/* the three paint chips (behind the app once it opens) */}
      {frame < pf(T.open) + 0.6 * FPS && fan.map((c, k) => (
        <div key={c.word} style={{ position: 'absolute', left: c.x - chipW / 2, top: fanCY - (chipW * SHOT_H) / SHOT_W / 2 + c.lift,
          transformOrigin: '50% 150%', transform: `rotate(${c.angle}deg) scale(${c.scale})`, opacity: Math.min(c.p * 2, 1) * (1 - fanOut) }}>
          <Chip w={chipW} hex={c.hex} title={c.ai} sub={c.word} u={u} />
        </div>
      ))}

      {/* the purple chip, opening into the real app */}
      {frame >= pf(T.youcoded) && (
        <div style={{ position: 'absolute', left: pcx - pw / 2, top: pcy - ph / 2, width: pw, height: ph, opacity: Math.min(1, yc * 2) * (1 - endP),
          transform: `scale(${1 - 0.08 * endP})` }}>
          {appIn < 1 && (
            <div style={{ position: 'absolute', inset: 0 }}>
              <div style={{ transform: `scale(${pw / chipW})`, transformOrigin: '0 0' }}>
                <Chip w={chipW} hex={C.purple} title={<Wordmark size={chipW * 0.15} />} sub="purple" u={u} labelOpacity={1 - opened * 1.6} />
              </div>
            </div>
          )}
          {appVisible && (
            <div style={{ position: 'absolute', inset: 0, borderRadius: 0.045 * pw * (1 - opened) + 1.6 * u * opened, overflow: 'hidden', opacity: appIn,
              boxShadow: `0 ${1.2 * u}px ${4 * u}px rgba(33,21,44,0.22), 0 0 0 1px rgba(33,21,44,0.08)` }}>
              {isLook && lookP < 1 && <Img src={staticFile(`stills/take4x/${prevStill}`)} style={{ position: 'absolute', width: '100%', height: '100%' }} />}
              <Img src={staticFile(`stills/take4x/${still}`)} style={{ position: 'absolute', width: '100%', height: '100%', opacity: isLook ? lookP : 1 }} />
            </div>
          )}
        </div>
      )}

      {/* the collected chips, under the app's own model picker */}
      {n > 0 && rowOut < 1 && (
        <div style={{ position: 'absolute', left: 0, top: tagY - 0.35 * tagH, width: W, height: tagH * 1.6, opacity: 1 - rowOut,
          WebkitMaskImage: `linear-gradient(90deg, #000 0, #000 ${safeRight - 6 * u}px, transparent ${safeRight}px)`,
          maskImage: `linear-gradient(90deg, #000 0, #000 ${safeRight - 6 * u}px, transparent ${safeRight}px)` }}>
          {collected.map((c, k) => {
            const age = n - 1 - k;                                       // 0 = newest
            const slotX = appX + (age - 1 + pushP) * (tagW + tagGap);    // older chips slide one slot right as a new one lands
            const isNew = age === 0;
            const x = isNew ? appX : slotX;
            const y = isNew ? (1 - pushP) * -1.6 * tagH : 0;
            const o = isNew ? Math.min(1, pushP * 1.8) : 1;
            if (x > W || rowGone >= 1) return null;
            return (
              <div key={c.still} style={{ position: 'absolute', left: x, top: y + 0.35 * tagH, opacity: o * (isNew ? 1 : 0.62) * (1 - rowGone) }}>
                <Tag w={tagW} h={tagH} hex={c.hex!} name={c.ai!} active={isNew ? 1 : 0} />
              </div>
            );
          })}
          {/* the palette: every chip collected, as one strip of swatches the width of the app, oldest first */}
          {allP > 0 && collected.map((c, k) => {
            const p = rampT(frame, T.all + 0.04 * k, 0.4);
            return <div key={'sw' + c.still} style={{ position: 'absolute', left: appX + k * (sw + swGap), top: 0.35 * tagH + (tagH - sw) / 2,
              width: sw, height: sw, borderRadius: 0.24 * sw, background: c.hex, opacity: p, transform: `scale(${0.6 + 0.4 * p})`,
              boxShadow: `0 ${0.1 * sw}px ${0.3 * sw}px rgba(33,21,44,0.16)` }} />;
          })}
          {/* the notch: points from the newest chip up at the picker it names */}
          <div style={{ position: 'absolute', left: appX + PICKER_CX * appW - 0.9 * u, top: 0.35 * tagH - 0.9 * u, width: 0, height: 0,
            borderLeft: `${0.9 * u}px solid transparent`, borderRight: `${0.9 * u}px solid transparent`, borderBottom: `${0.9 * u}px solid ${newest?.hex ?? C.purple}`,
            opacity: Math.min(1, pushP * 2) * (1 - allP) }} />
        </div>
      )}

      {/* the small print, whenever another company's AI is named */}
      <div style={{ position: 'absolute', left: tall ? 0 : headX, right: tall ? 0 : undefined, top: tall ? 0.78 * H : 0.9 * H, textAlign: tall ? 'center' : 'left',
        fontFamily: DMSANS, fontWeight: 500, fontSize: 1.35 * u, color: C.plum2, opacity: 0.8 * fine }}>
        youcoded is not affiliated with these companies.
      </div>

      {/* the end card: the icon and the joined youcoded.ai logo (never a bare name beside a separate address) */}
      {frame >= pf(T.end) && (() => {
        const a = (d: number) => rampT(frame, T.end + 0.42 + d, 0.55);
        const rise = (p: number) => ({ opacity: p, transform: `translateY(${(1 - p) * 1.2 * u}px)` });
        return (
          <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', paddingBottom: tall ? 6 * u : 3 * u }}>
            <div style={{ opacity: a(0), transform: `scale(${0.86 + 0.14 * a(0)})` }}><Icon size={14 * u} /></div>
            <div style={{ height: 2 * u }} />
            <div style={rise(a(0.12))}><Wordmark size={7 * u} ai="same" /></div>
            <div style={{ height: 3 * u }} />
            <div style={{ ...rise(a(0.3)), fontFamily: DMSANS, fontWeight: 500, fontSize: 2 * u, color: C.plum2 }}>Free · Windows · Mac · Linux · Android</div>
          </AbsoluteFill>
        );
      })()}
    </AbsoluteFill>
  );
};
