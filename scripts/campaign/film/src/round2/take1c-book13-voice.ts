// Round 13 "book": take 1C on the storyteller's second read. Imported FIRST by entry-take1c-book13.tsx.
// take1c-book13.json is written by scripts/campaign/sound/songbook/src/film_r13_book.py (film_timing()): her
// word times on the film's clock after the score's pause edits, the film's length and the close delay.
import { selectVoice, Word } from './take1c-voice';
import t from './take1c-book13.json';

// WHY audio null: the film is rendered muted and her treated voice and the music are mixed as one job
// (film_r13_book.py deliver), so the picture never carries a second copy of her voice
selectVoice({ words: t.words as Word[], audio: null, length: t.length, closeDelay: t.closeDelay });
