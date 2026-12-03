import { WORDS } from './wordlist.js';

const SETS = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?/~',
};

/** Unbiased random integer in [0, max) using the Web Crypto API. */
export function randomInt(max) {
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  let x;
  do {
    crypto.getRandomValues(buf);
    x = buf[0];
  } while (x >= limit);
  return x % max;
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Random password: letters always, numbers / symbols optional. */
export function generateRandom({ length = 20, numbers = true, symbols = false } = {}) {
  const chosen = [SETS.lower, SETS.upper];
  if (numbers) chosen.push(SETS.digits);
  if (symbols) chosen.push(SETS.symbols);
  const all = chosen.join('');
  // Guarantee at least one character from each selected set.
  const chars = chosen.map((set) => set[randomInt(set.length)]);
  while (chars.length < length) chars.push(all[randomInt(all.length)]);
  const password = shuffle(chars).slice(0, length).join('');
  return { password, bits: Math.round(length * Math.log2(all.length)) };
}

/** Memorable passphrase made of random words, e.g. "Otter-Maple-Comet-42". */
export function generateMemorable({ words = 4, separator = '-', capitalize = true, number = true } = {}) {
  const parts = Array.from({ length: words }, () => {
    const w = WORDS[randomInt(WORDS.length)];
    return capitalize ? w[0].toUpperCase() + w.slice(1) : w;
  });
  let bits = words * Math.log2(WORDS.length);
  if (number) {
    parts.splice(randomInt(parts.length + 1), 0, String(randomInt(100)));
    bits += Math.log2(100);
  }
  return { password: parts.join(separator), bits: Math.round(bits) };
}

/** Numeric PIN. */
export function generatePin({ length = 6 } = {}) {
  const password = Array.from({ length }, () => SETS.digits[randomInt(10)]).join('');
  return { password, bits: Math.round(length * Math.log2(10)) };
}

/** Rough strength estimate. Pass `bits` when the true entropy is known (e.g. generated). */
export function passwordStrength(pw, knownBits) {
  if (!pw) return { score: 0, label: '', bits: 0 };
  let bits = knownBits;
  if (bits == null) {
    let pool = 0;
    if (/[a-z]/.test(pw)) pool += 26;
    if (/[A-Z]/.test(pw)) pool += 26;
    if (/\d/.test(pw)) pool += 10;
    if (/[^a-zA-Z0-9]/.test(pw)) pool += 32;
    bits = pw.length * Math.log2(pool || 1);
    if (/^(.)\1+$/.test(pw)) bits = Math.min(bits, 10);
  }
  const score = bits < 28 ? 0 : bits < 40 ? 1 : bits < 60 ? 2 : bits < 80 ? 3 : 4;
  const label = ['Very weak', 'Weak', 'Fair', 'Strong', 'Very strong'][score];
  return { score, label, bits: Math.round(bits) };
}
