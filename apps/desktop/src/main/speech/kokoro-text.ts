/**
 * Text to Kokoro's input, without the model (docs/briefs/B50-natural-voices.md): the voices we
 * ship, the text tidied for speaking, split into pieces the model takes, phonemes made into
 * token ids, and samples made into a WAV file. Pure, so it is tested without the model.
 *
 * The tidying and the phoneme fixes follow kokoro-js (https://github.com/hexgrad/kokoro,
 * kokoro.js; Apache 2.0, docs/licences.md), which follows Kokoro's own Python code.
 */

/** A voice we ship: its file (`voices/<id>.bin`), name and accent. */
export interface KokoroVoice {
  id: string;
  name: string;
  /** `en-GB` or `en-US`: which pronunciation eSpeak NG uses. */
  language: 'en-GB' | 'en-US';
}

/** The voices `scripts/fetch-kokoro.mjs` fetches, best first within each accent. */
export const KOKORO_VOICES: readonly KokoroVoice[] = [
  { id: 'bf_emma', name: 'Emma', language: 'en-GB' },
  { id: 'bm_george', name: 'George', language: 'en-GB' },
  { id: 'bf_isabella', name: 'Isabella', language: 'en-GB' },
  { id: 'bm_fable', name: 'Fable', language: 'en-GB' },
  { id: 'af_heart', name: 'Heart', language: 'en-US' },
  { id: 'af_bella', name: 'Bella', language: 'en-US' },
  { id: 'af_nicole', name: 'Nicole', language: 'en-US' },
  { id: 'af_sarah', name: 'Sarah', language: 'en-US' },
  { id: 'am_michael', name: 'Michael', language: 'en-US' },
  { id: 'am_fenrir', name: 'Fenrir', language: 'en-US' },
];

/** Kokoro's audio: 24,000 samples a second, one channel. */
export const KOKORO_SAMPLE_RATE = 24_000;
/** A voice file is 510 rows of 256: one style for each length of input. */
export const STYLE_SIZE = 256;
const STYLE_ROWS = 510;
/** The most tokens the model takes at once, its two end markers included. */
export const MAX_TOKENS = 510;
/** A piece of text spoken at once: short enough that its phonemes fit MAX_TOKENS. */
export const MAX_PIECE = 300;
/** The pause between pieces, in seconds. */
export const PIECE_GAP = 0.12;

/** A year as said: 1984 → "19 84", 2005 → "2005", 2026 → "20 26". */
function year(text: string): string {
  if (text.includes('.')) return text;
  if (text.includes(':')) {
    const [hours, minutes] = text.split(':').map(Number) as [number, number];
    if (minutes === 0) return `${hours} o'clock`;
    return minutes < 10 ? `${hours} oh ${minutes}` : `${hours} ${minutes}`;
  }
  const value = parseInt(text.slice(0, 4), 10);
  if (value < 1100 || value % 1000 < 10) return text;
  const century = text.slice(0, 2);
  const rest = parseInt(text.slice(2, 4), 10);
  const plural = text.endsWith('s') ? 's' : '';
  if (value % 1000 >= 100 && value % 1000 <= 999) {
    if (rest === 0) return `${century} hundred${plural}`;
    if (rest < 10) return `${century} oh ${rest}${plural}`;
  }
  return `${century} ${rest}${plural}`;
}

/** £3.50 → "3 pounds and 50 pence"; $1 → "1 dollar". */
function money(text: string): string {
  const unit = text[0] === '$' ? 'dollar' : 'pound';
  const amount = text.slice(1);
  if (Number.isNaN(Number(amount))) return `${amount} ${unit}s`;
  if (!amount.includes('.')) return `${amount} ${unit}${amount === '1' ? '' : 's'}`;
  const [whole, part = ''] = amount.split('.') as [string, string];
  const small = parseInt(part.padEnd(2, '0'), 10);
  const smallUnit =
    text[0] === '$' ? (small === 1 ? 'cent' : 'cents') : small === 1 ? 'penny' : 'pence';
  return `${whole} ${unit}${whole === '1' ? '' : 's'} and ${small} ${smallUnit}`;
}

/** 3.14 → "3 point 1 4". */
function decimal(text: string): string {
  const [whole, part = ''] = text.split('.') as [string, string];
  return `${whole} point ${part.split('').join(' ')}`;
}

/** The text as it should be said: quotes, titles, years, money and decimals in words. */
export function tidyForSpeech(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”«»]/g, '"')
    .replace(/[^\S \n]/g, ' ')
    .replace(/ {2,}/g, ' ')
    .replace(/\bD[Rr]\.(?= [A-Z])/g, 'Doctor')
    .replace(/\b(?:Mr\.|MR\.(?= [A-Z]))/g, 'Mister')
    .replace(/\b(?:Ms\.|MS\.(?= [A-Z]))/g, 'Miss')
    .replace(/\b(?:Mrs\.|MRS\.(?= [A-Z]))/g, 'Mrs')
    .replace(/\betc\.(?! [A-Z])/gi, 'etc')
    .replace(/\d*\.\d+|\b\d{4}s?\b|(?<!:)\b(?:[1-9]|1[0-2]):[0-5]\d\b(?!:)/g, year)
    .replace(/(?<=\d),(?=\d)/g, '')
    .replace(
      /[$£]\d+(?:\.\d+)?(?: hundred| thousand| (?:[bm]|tr)illion)*\b|[$£]\d+\.\d\d?\b/gi,
      money,
    )
    .replace(/\d*\.\d+/g, decimal)
    .replace(/(?<=\d)-(?=\d)/g, ' to ')
    .replace(/(?<=\d)S/g, ' S')
    .replace(/(?<=[BCDFGHJ-NP-TV-Z])'?s\b/g, "'S")
    .replace(/(?<=X')S\b/g, 's')
    .replace(/(?:[A-Za-z]\.){2,} [a-z]/g, (each) => each.replace(/\./g, '-'))
    .replace(/(?<=[A-Z])\.(?=[A-Z])/gi, '-')
    .trim();
}

/**
 * The text in pieces of at most `max` characters, split after sentences, then after commas,
 * then between words: each piece is spoken on its own and the sounds joined.
 */
export function speechPieces(text: string, max = MAX_PIECE): string[] {
  const sentences = text.match(/[^.!?…\n]+(?:[.!?…]+["')\]]*|\n+|$)/g) ?? [];
  const pieces: string[] = [];
  const push = (piece: string) => {
    const trimmed = piece.trim();
    if (trimmed) pieces.push(trimmed);
  };
  for (const sentence of sentences) {
    if (sentence.trim().length <= max) {
      push(sentence);
      continue;
    }
    let current = '';
    for (const word of sentence.split(/(?<=[,;:—])\s+|\s+/)) {
      if (current && current.length + 1 + word.length > max) {
        push(current);
        current = '';
      }
      current = current ? `${current} ${word}` : word;
    }
    push(current);
  }
  // Short pieces joined back up to `max`, so the model hears whole phrases.
  const joined: string[] = [];
  for (const piece of pieces) {
    const last = joined.at(-1);
    if (last !== undefined && last.length + 1 + piece.length <= max && !/[.!?…]$/.test(last)) {
      joined[joined.length - 1] = `${last} ${piece}`;
    } else joined.push(piece);
  }
  return joined;
}

/** The punctuation Kokoro hears as pauses, kept out of eSpeak NG and put back after. */
export const PAUSES = /(\s*[;:,.!?¡¿—…"«»“”(){}[\]]+\s*)+/g;

/** eSpeak NG's phonemes as Kokoro was trained on them. */
export function fixPhonemes(phonemes: string, language: KokoroVoice['language']): string {
  let fixed = phonemes
    .replace(/kəkˈoːɹoʊ/g, 'kˈoʊkəɹoʊ')
    .replace(/kəkˈɔːɹəʊ/g, 'kˈəʊkəɹəʊ')
    .replace(/ʲ/g, 'j')
    .replace(/r/g, 'ɹ')
    .replace(/x/g, 'k')
    .replace(/ɬ/g, 'l')
    .replace(/(?<=[a-zɹː])(?=hˈʌndɹɪd)/g, ' ')
    .replace(/ z(?=[;:,.!?¡¿—…"«»“” ]|$)/g, 'z');
  if (language === 'en-US') fixed = fixed.replace(/(?<=nˈaɪn)ti(?!ː)/g, 'di');
  return fixed.trim();
}

/** Phonemes as the model's token ids: an end marker (0) each side, unknown signs dropped. */
export function tokenIds(phonemes: string, vocabulary: Readonly<Record<string, number>>): number[] {
  const ids = [...phonemes]
    .map((sign) => vocabulary[sign])
    .filter((id): id is number => id !== undefined);
  return [0, ...ids.slice(0, MAX_TOKENS - 2), 0];
}

/** The voice's style for an input of `tokens` ids: the row for its length, without the markers. */
export function styleFor(voice: Float32Array, tokens: number): Float32Array {
  const row = Math.min(Math.max(tokens - 2, 0), STYLE_ROWS - 1);
  return voice.slice(row * STYLE_SIZE, (row + 1) * STYLE_SIZE);
}

/** Samples (−1 to 1) as a 16-bit mono WAV file. */
export function wavFile(samples: Float32Array, rate = KOKORO_SAMPLE_RATE): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string) => {
    for (let i = 0; i < value.length; i += 1) view.setUint8(at + i, value.charCodeAt(i));
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i += 1) {
    const sample = Math.max(-1, Math.min(1, samples[i]!));
    view.setInt16(44 + i * 2, Math.round(sample * 32767), true);
  }
  return bytes;
}
