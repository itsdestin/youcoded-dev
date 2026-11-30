// Round 13 entry for "Own everything" (take3, tall and wide) and the 15-second Make it mine feed cut's new end card.
// WHY its own entry (as entry-take1b.tsx): several agents edit Root.tsx and build films side by side; a mistake in
// another film's files must not stop these from rendering.
//
// WHY "own15-endcard": the 15-second cut (key "own15", round 11's approved final) is cut with ffmpeg from the round-4
// Make it mine film, whose end card (frame 393 on, 13.1 s) sets the bare "youcoded" name with a separate
// "youcoded.ai" under it. The brand guide (§3) now says never beside a separate address, so only those 57 frames are
// re-made here with the joined youcoded.ai logo; the picture before 13.1 s and the approved sound are not touched.
// The card keeps the kit EndCard's look and build timing (icon, then the name 0.054 s later, then the platforms) and
// starts on the same frame, so the cut from the desert lands exactly where it did.
import React from 'react';
import { AbsoluteFill, Composition, registerRoot, useCurrentFrame } from 'remotion';
import { C, DMSANS, FPS } from '../brand';
import { Day, Icon, Wordmark, ramp, useU } from '../kit';
import { Take3, T3_FRAMES } from './take3';

const OWN15_CARD_AT = 393 / FPS;   // 13.1 s: the first lavender frame of round 11's own15-final.mp4 (measured)

/** The brand guide's end card (§7) with the joined logo: icon 14u · gap 2u · youcoded.ai 7u · gap 5u · platforms 2u.
 *  WHY no separate address line: the joined logo IS the address. WHY 5u (the guide's 6u + 1u around a 3u address
 *  line, less the address): the platforms keep about the distance from the name they had before. */
const JoinedEndCard: React.FC<{ at: number }> = ({ at }) => {
  const frame = useCurrentFrame(); const u = useU();
  if (frame < at * FPS) return null;
  const a = (d: number) => ramp(frame, at + d * 0.45, at + d * 0.45 + 0.5);   // kit EndCard's build, unchanged
  const rise = (p: number) => ({ opacity: p, transform: `translateY(${(1 - p) * 1.2 * u}px)` });
  const icon = a(0);
  return (
    <AbsoluteFill>
      <Day />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', paddingBottom: 3 * u }}>
        <div style={{ opacity: icon, transform: `scale(${0.86 + 0.14 * icon})` }}><Icon size={14 * u} /></div>
        <div style={{ height: 2 * u }} />
        <div style={rise(a(0.12))}><Wordmark size={7 * u} ai="same" /></div>
        <div style={{ height: 5 * u }} />
        <div style={{ ...rise(a(0.36)), fontFamily: DMSANS, fontWeight: 500, fontSize: 2 * u, color: C.plum2 }}>Free · Windows · Mac · Linux · Android</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
const Own15EndCard: React.FC = () => <AbsoluteFill style={{ background: C.lavender }}><JoinedEndCard at={OWN15_CARD_AT} /></AbsoluteFill>;

const Root: React.FC = () => (
  <>
    <Composition id="take3" component={Take3} fps={FPS} width={1080} height={1920} durationInFrames={T3_FRAMES} />
    <Composition id="take3-wide" component={Take3} fps={FPS} width={1920} height={1080} durationInFrames={T3_FRAMES} />
    <Composition id="own15-endcard" component={Own15EndCard} fps={FPS} width={1920} height={1080} durationInFrames={15 * FPS} />
  </>
);
registerRoot(Root);
