// Renders only "take1c-book13": the storybook film timed to the storyteller's second read (round 13).
// WHY its own entry: the voice must be chosen before any cue module runs (see take1c-voice.ts), and the
// shared Root.tsx keeps take1c on Lily's read.
import './take1c-book13-voice';
import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { FPS } from '../brand';
import { Take1C } from './take1c';
import { VOICE } from './take1c-voice';

const Root: React.FC = () => (
  <Composition id="take1c-book13" component={Take1C} fps={FPS} width={1920} height={1080} durationInFrames={Math.round(VOICE.length * FPS)} />
);
registerRoot(Root);
