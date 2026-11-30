import { describe, expect, it } from 'vitest';
import {
  KOKORO_SAMPLE_RATE,
  MAX_PIECE,
  MAX_TOKENS,
  STYLE_SIZE,
  fixPhonemes,
  speechPieces,
  styleFor,
  tidyForSpeech,
  tokenIds,
  wavFile,
} from './kokoro-text';

describe('tidyForSpeech', () => {
  it('says years, money, decimals, ranges and titles as words', () => {
    expect(tidyForSpeech('In 2026, and the 1990s.')).toBe('In 20 26, and the 19 90s.');
    expect(tidyForSpeech('It costs £18.60 or $1.')).toBe(
      'It costs 18 pounds and 60 pence or 1 dollar.',
    );
    expect(tidyForSpeech('Pi is 3.14.')).toBe('Pi is 3 point 1 4.');
    expect(tidyForSpeech('Pages 4-6')).toBe('Pages 4 to 6');
    expect(tidyForSpeech('Dr. Smith met Mr. Jones')).toBe('Doctor Smith met Mister Jones');
    expect(tidyForSpeech('“Hello”, she said’s')).toBe('"Hello", she said\'s');
    expect(tidyForSpeech('55,550 people')).toBe('55550 people');
  });
});

describe('speechPieces', () => {
  it('keeps short text whole and splits long text after sentences, each piece short enough', () => {
    expect(speechPieces('One. Two!')).toEqual(['One.', 'Two!']);
    const long = Array.from({ length: 40 }, (_, i) => `Sentence number ${i} is here.`).join(' ');
    const pieces = speechPieces(long);
    expect(pieces.length).toBeGreaterThan(1);
    for (const piece of pieces) expect(piece.length).toBeLessThanOrEqual(MAX_PIECE);
    expect(pieces.join(' ')).toBe(long);
  });

  it('splits one very long sentence between words', () => {
    const words = Array.from({ length: 200 }, (_, i) => `word${i}`).join(' ');
    const pieces = speechPieces(words, 100);
    for (const piece of pieces) expect(piece.length).toBeLessThanOrEqual(100);
    expect(pieces.join(' ')).toBe(words);
  });
});

describe('fixPhonemes', () => {
  it('turns eSpeak NG’s signs into the ones Kokoro knows', () => {
    expect(fixPhonemes('ræx ʲ ɬ', 'en-GB')).toBe('ɹæk j l');
    expect(fixPhonemes('nˈaɪnti', 'en-US')).toBe('nˈaɪndi');
    expect(fixPhonemes('nˈaɪnti', 'en-GB')).toBe('nˈaɪnti');
  });
});

describe('tokenIds and styleFor', () => {
  const vocabulary = { a: 1, b: 2 };

  it('marks each end, drops unknown signs, and never passes the model’s limit', () => {
    expect(tokenIds('ab?a', vocabulary)).toEqual([0, 1, 2, 1, 0]);
    const ids = tokenIds('a'.repeat(2000), vocabulary);
    expect(ids).toHaveLength(MAX_TOKENS);
    expect(ids[0]).toBe(0);
    expect(ids.at(-1)).toBe(0);
  });

  it('takes the style for the input’s length, its markers left out', () => {
    const voice = new Float32Array(510 * STYLE_SIZE).map((_, i) => Math.floor(i / STYLE_SIZE));
    expect(styleFor(voice, 7)[0]).toBe(5);
    expect(styleFor(voice, 7)).toHaveLength(STYLE_SIZE);
    expect(styleFor(voice, 2)[0]).toBe(0);
    expect(styleFor(voice, 9999)[0]).toBe(509);
  });
});

describe('wavFile', () => {
  it('writes 16-bit mono at 24 kHz, clipping what is too loud', () => {
    const bytes = wavFile(Float32Array.of(0, 1, -1, 2));
    const view = new DataView(bytes.buffer);
    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe('RIFF');
    expect(new TextDecoder().decode(bytes.slice(8, 12))).toBe('WAVE');
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(KOKORO_SAMPLE_RATE);
    expect(view.getUint32(40, true)).toBe(8);
    expect(bytes).toHaveLength(44 + 8);
    expect([1, 2, 3].map((i) => view.getInt16(44 + i * 2, true))).toEqual([32767, -32767, 32767]);
  });
});
