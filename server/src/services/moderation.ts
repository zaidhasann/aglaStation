/**
 * Unified Unicode, Leetspeak, and Hinglish/Hindi (Devanagari)/English Content Moderation Filter
 */

const HOMOGLYPH_MAP: Record<string, string> = {
  '@': 'a',
  '4': 'a',
  '8': 'b',
  '3': 'e',
  '1': 'i',
  '!': 'i',
  '|': 'i',
  '0': 'o',
  '5': 's',
  '$': 's',
  '7': 't',
  '+': 't',
};

const LATIN_PROFANITY_ROOTS = [
  // English
  'asshole',
  'bastard',
  'bitch',
  'blowjob',
  'cunt',
  'dick',
  'fag',
  'faggot',
  'fuck',
  'fucker',
  'fucking',
  'motherfucker',
  'nigger',
  'nigga',
  'pussy',
  'shit',
  'slut',
  'whore',
  // Hindi / Hinglish transliterations
  'bhenchod',
  'behenchod',
  'bc',
  'madarchod',
  'mc',
  'chutiya',
  'choot',
  'gaand',
  'gand',
  'gandu',
  'lund',
  'lauda',
  'loda',
  'harami',
  'saala',
  'kameena',
  'kamina',
  'randi',
  'bhosdi',
  'bhosdike',
  'bhadwe',
  'bhadwa',
  'chinal',
  'tatte',
  'muth',
];

// Hindi (Devanagari) offensive terms
const DEVANAGARI_PROFANITY = [
  'बहनचोद',
  'भेनचोद',
  'मादरचोद',
  'चूतिया',
  'गांडू',
  'गांड',
  'लंड',
  'लौड़ा',
  'हरामी',
  'कमीना',
  'रंडी',
  'भोसड़ी',
  'भोसड़ीके',
  'भड़वे',
  'भड़वा',
  'छिनाल',
  'साला',
];

/**
 * Normalizes Latin text: Unicode NFKD, strips accents, replaces common leetspeak glyphs, removes zero-width chars.
 */
export function normalizeText(raw: string): string {
  if (!raw) return '';

  const normalized = raw.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  let result = '';
  for (const ch of normalized) {
    result += HOMOGLYPH_MAP[ch] || ch;
  }

  return result.replace(/[\u200B-\u200D\uFEFF]/g, '');
}

/**
 * Checks whether the text contains abusive / offensive terms in English, Hindi (Devanagari), or Hinglish.
 * Uses word-boundary matching to avoid false positives across adjacent words.
 */
export function containsProfanity(text: string): boolean {
  if (!text) return false;

  // 1. Check Devanagari terms on NFC-normalized text with space/punctuation boundaries
  const devanagariClean = text.normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '');
  const devanagariTokens = devanagariClean.split(/[\s.,!?;:'"()\-_/\\]+/).filter(Boolean);
  for (const token of devanagariTokens) {
    if (DEVANAGARI_PROFANITY.includes(token)) {
      return true;
    }
  }

  // 2. Check Latin/Hinglish terms on word boundaries
  const normalized = normalizeText(text);
  const words = normalized.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);

  for (const word of words) {
    if (LATIN_PROFANITY_ROOTS.includes(word)) {
      return true;
    }
  }

  // 3. Catch obfuscated single-letter-separated words like "f.u.c.k" or "f u c k"
  // Only collapse runs of single-character tokens (3+ single chars in a row)
  const rawTokens = normalized.split(/[\s._\-*]+/).filter(Boolean);
  let singleCharRun = '';
  for (const tok of rawTokens) {
    if (tok.length === 1 && /[a-z0-9]/.test(tok)) {
      singleCharRun += tok;
    } else {
      if (singleCharRun.length >= 2 && LATIN_PROFANITY_ROOTS.includes(singleCharRun)) {
        return true;
      }
      singleCharRun = '';
    }
  }
  if (singleCharRun.length >= 2 && LATIN_PROFANITY_ROOTS.includes(singleCharRun)) {
    return true;
  }

  return false;
}

/**
 * Sanitizes input (replaces profanities or trims to maxLen).
 */
export function sanitizeInput(text: string, maxLen = 300): { cleanText: string; isFlagged: boolean } {
  if (!text) return { cleanText: '', isFlagged: false };
  const trimmed = text.trim().slice(0, maxLen);
  const flagged = containsProfanity(trimmed);
  return {
    cleanText: flagged ? '[Censored message]' : trimmed,
    isFlagged: flagged,
  };
}
