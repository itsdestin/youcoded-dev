import React from 'react';
import { Composition, Still } from 'remotion';
import { FPS } from './brand';
import { Banner, LinkedIn, LinkedInIcon, Poster, WordmarkAiSheet, type LinkedInProps } from './posters';
import { Take1 } from './round2/take1';
import { Take1B } from './round2/take1b';
import { FILM_FRAMES as T1B_FRAMES } from './round2/take1b-cues';
import { Take1C } from './round2/take1c';
import { Take2 } from './round2/take2';
import { Mim15R15, MIM15_R15_FRAMES } from './round2/mim15-r15';
import { Take3, T3_FRAMES } from './round2/take3';
import { Take4, T4_FRAMES, T4_R13_FRAMES } from './round2/take4';
import { Take4B, T4B_FRAMES } from './round2/take4b';
import { Take4V1, T4V1_FRAMES } from './round2/take4v1';
import { Take4V2, T4V2_FRAMES } from './round2/take4v2';
import { Take4V3, T4V3_FRAMES } from './round2/take4v3';
import { Take4X, T4X_FRAMES } from './round2/take4x';
import { Hero30, Hero60, ShortFounder, ShortHouse, ShortRent, ShortYours } from './films';

// Poster sizes: name → pixels. Social 4:5 and 9:16 are the brand guide's two; the rest are the
// shapes posters and adverts are actually bought in.
const POSTER_SIZES: Record<string, [number, number]> = {
  'social-4x5': [2160, 2700], 'story-9x16': [2160, 3840], 'print-24x36': [4800, 7200],
  'square': [2160, 2160], 'landscape-16x9': [3840, 2160], 'link-1200x628': [2400, 1256],
};
const IDEAS = ['own', 'ask', 'quote', 'everyone', 'nothing', 'own-data', 'own-intelligence', 'own-software', 'own-everything', 'own-all'] as const;
// Standard web advert slots, rendered at twice their size so they stay sharp on dense screens.
const BANNERS: [number, number][] = [[300, 250], [336, 280], [300, 600], [160, 600], [728, 90], [970, 250], [320, 50], [320, 100]];

// Every deliverable is one composition: `npx remotion render src/index.ts <id> out/<id>.mp4`.
// LinkedIn cover alternatives: every line is the brand guide's own (tagline, headline, "stands for") or one it names as good.
const LOOKS = ['chat--golden-sunbreak', 'chat--cotton-candy-sky', 'chat--meadow-mist'];   // three bright, clearly different looks; the plain dark one read as an empty box at this size
const LINKEDIN: [string, LinkedInProps][] = [
  ['a-tagline', { look: 'night', head: 'open source *everything.*' }],
  ['b-yours', { look: 'day', head: 'make your technology / useful, fun, *yours.*', shots: LOOKS }],
  ['c-asking', { look: 'night', head: 'make anything you can / imagine, *just by asking.*', shots: LOOKS }],
  ['d-own-row', { look: 'day', head: 'own your data. intelligence. software. *everything.*' }],
  ['e-updates', { look: 'day', head: 'stop waiting / for *updates.*', shots: LOOKS }],
  ['f-own-not-rent', { look: 'night', head: 'software you *own,* not rent.' }],
  // round 2 (Destin: likes the own-row; wants "make your technology yours"; one joined youcoded.ai logo)
  ['own-row-day', { look: 'day', head: 'own your data. intelligence. software. *everything.*', ai: 'same' }],
  ['own-row-night', { look: 'night', head: 'own your data. intelligence. software. *everything.*', ai: 'same' }],
  ['yours-day', { look: 'day', head: 'make your technology *yours.*', ai: 'same' }],
  ['yours-night', { look: 'night', head: 'make your technology *yours.*', ai: 'same' }],
  ['yours-app-day', { look: 'day', head: 'make your / technology *yours.*', shots: LOOKS, ai: 'same' }],
  ['yours-app-night', { look: 'night', head: 'make your / technology *yours.*', shots: LOOKS, ai: 'same' }],
];
export const Root: React.FC = () => (
  <>
    <Composition id="hero60" component={Hero60} fps={FPS} width={1920} height={1080} durationInFrames={60 * FPS} />
    <Composition id="hero30" component={Hero30} fps={FPS} width={1920} height={1080} durationInFrames={30 * FPS} />
    <Composition id="short-house" component={ShortHouse} fps={FPS} width={1080} height={1920} durationInFrames={15 * FPS} />
    <Composition id="short-yours" component={ShortYours} fps={FPS} width={1080} height={1920} durationInFrames={15 * FPS} />
    <Composition id="short-rent" component={ShortRent} fps={FPS} width={1080} height={1920} durationInFrames={15 * FPS} />
    <Composition id="short-founder" component={ShortFounder} fps={FPS} width={1080} height={1920} durationInFrames={20 * FPS} />
    {/* Round two (2026-11-20). Each take owns one file under src/round2; lengths are set there via the exported DURATION if it differs. */}
    {/* WHY 75 s exactly: Destin's length for the fairytale (2026-11-20); the narration ends at 71.5 s. */}
    <Composition id="take1" component={Take1} fps={FPS} width={1920} height={1080} durationInFrames={75 * FPS} defaultProps={{ narrator: true }} />
    <Composition id="take1-type" component={Take1} fps={FPS} width={1920} height={1080} durationInFrames={75 * FPS} defaultProps={{ narrator: false }} />
    {/* WHY from the cues (round 13): the storyteller's untightened read runs longer than 75 s */}
    <Composition id="take1b" component={Take1B} fps={FPS} width={1920} height={1080} durationInFrames={T1B_FRAMES} />
    <Composition id="take1c" component={Take1C} fps={FPS} width={1920} height={1080} durationInFrames={75 * FPS} />
    <Composition id="take2" component={Take2} fps={FPS} width={1920} height={1080} durationInFrames={60 * FPS} />
    {/* round 15: the middle of the Make it mine 15 s cut (5.6-13.1 s), spliced between round 13's opening and end card */}
    <Composition id="mim15-r15" component={Mim15R15} fps={FPS} width={1920} height={1080} durationInFrames={MIM15_R15_FRAMES} />
    <Composition id="take3" component={Take3} fps={FPS} width={1080} height={1920} durationInFrames={T3_FRAMES} />
    <Composition id="take3-wide" component={Take3} fps={FPS} width={1920} height={1080} durationInFrames={T3_FRAMES} />
    {/* Take 4, "Purple is the new orange": 30 s on the approved round-11 purple score (round2/take4.tsx). */}
    <Composition id="take4" component={Take4} fps={FPS} width={1080} height={1920} durationInFrames={T4_FRAMES} />
    <Composition id="take4-wide" component={Take4} fps={FPS} width={1920} height={1080} durationInFrames={T4_FRAMES} />
    {/* Round 13 (14 s, music film_r13_purple.py): A "tight" = the same picture cut down; B "bolder" = rethought (take4b.tsx). */}
    <Composition id="take4a" component={Take4} fps={FPS} width={1080} height={1920} durationInFrames={T4_R13_FRAMES} defaultProps={{ cut: 'r13' as const }} />
    <Composition id="take4a-wide" component={Take4} fps={FPS} width={1920} height={1080} durationInFrames={T4_R13_FRAMES} defaultProps={{ cut: 'r13' as const }} />
    <Composition id="take4b" component={Take4B} fps={FPS} width={1080} height={1920} durationInFrames={T4B_FRAMES} />
    <Composition id="take4b-wide" component={Take4B} fps={FPS} width={1920} height={1080} durationInFrames={T4B_FRAMES} />
    {/* Round 14: three different ideas of the purple film, each on its own cut of the purple score (film_r14_purple.py):
        v1 the wheel, v2 the pull-back, v3 three into one (round2/take4v1-3.tsx, shared take4-r14.tsx). */}
    <Composition id="take4v1" component={Take4V1} fps={FPS} width={1080} height={1920} durationInFrames={T4V1_FRAMES} />
    <Composition id="take4v1-wide" component={Take4V1} fps={FPS} width={1920} height={1080} durationInFrames={T4V1_FRAMES} />
    <Composition id="take4v2" component={Take4V2} fps={FPS} width={1080} height={1920} durationInFrames={T4V2_FRAMES} />
    <Composition id="take4v2-wide" component={Take4V2} fps={FPS} width={1920} height={1080} durationInFrames={T4V2_FRAMES} />
    <Composition id="take4v3" component={Take4V3} fps={FPS} width={1080} height={1920} durationInFrames={T4V3_FRAMES} />
    <Composition id="take4v3-wide" component={Take4V3} fps={FPS} width={1920} height={1080} durationInFrames={T4V3_FRAMES} />
    {/* Round 16, take 4 rebuilt (round2/take4x.tsx, music film_r16_purple.py): paint chips, the purple one opens into
        the real app, and each rival colour drops in under the app's own model picker. */}
    <Composition id="take4x" component={Take4X} fps={FPS} width={1080} height={1920} durationInFrames={T4X_FRAMES} />
    <Composition id="take4x-wide" component={Take4X} fps={FPS} width={1920} height={1080} durationInFrames={T4X_FRAMES} />
    {IDEAS.flatMap((idea) => Object.entries(POSTER_SIZES).map(([name, [w, h]]) => (
      <Still key={`${idea}-${name}`} id={`poster-${idea}-${name}`} component={Poster} width={w} height={h} defaultProps={{ idea }} />
    )))}
    {/* LinkedIn page: 6:1 cover and square profile picture */}
    <Still id="wordmark-ai" component={WordmarkAiSheet} width={2400} height={1000} />
    <Still id="linkedin-icon" component={LinkedInIcon} width={800} height={800} />
    {LINKEDIN.map(([id, props]) => <Still key={id} id={`linkedin-${id}`} component={LinkedIn} width={4200} height={700} defaultProps={props} />)}
    {BANNERS.map(([w, h]) => <Still key={`${w}x${h}`} id={`banner-${w}x${h}`} component={Banner} width={w * 2} height={h * 2} />)}
  </>
);
