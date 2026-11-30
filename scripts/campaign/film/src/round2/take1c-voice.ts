// Which narration take 1C is timed to. Every cue in the film reads its word times from VOICE.words, so the
// whole book re-times itself to whichever read is chosen.
// WHY a switch, not a second copy of the film (round 13): the storybook film is now delivered with the
// storyteller's second read, re-timed with its music (film_r13_book.py), while the "take1c" composition in
// Root.tsx keeps Lily's read unchanged. A separate entry (entry-take1c-book13.tsx) imports its selector
// module FIRST, which calls selectVoice() before any cue module is evaluated; ES modules run in import order.
import lily from './take1-words-lily.json';

export type Word = { w: string; start: number; end: number };
export type Voice = {
  words: Word[];
  /** The narration file in public/, or null when the film is rendered muted and the sound is muxed after. */
  audio: string | null;
  /** The film's length in seconds. */
  length: number;
  /** How much later than take1c's own rule the book closes (so the quill lands just before the music's name). */
  closeDelay: number;
};

export const VOICE: Voice = { words: lily as Word[], audio: 'audio/voice-take1-lily.wav', length: 75, closeDelay: 0 };

export const selectVoice = (v: Voice) => { Object.assign(VOICE, v); };
