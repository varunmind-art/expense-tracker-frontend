/**
 * Natural-language quick-add parser & command filter for the ⌘K Command Palette.
 *
 * Examples:
 *   "350 coffee swiggy"        -> { amount: '350', note: 'coffee', merchant: 'Swiggy', type: 'EXPENSE' }
 *   "₹1,250.50 milk @blinkit"  -> { amount: '1250.5', note: 'milk', merchant: 'Blinkit', type: 'EXPENSE' }
 *   "save 15000 nifty sip"     -> { amount: '15000', note: 'nifty sip', merchant: '', type: 'SAVINGS' }
 *   "500 lunch"                -> { amount: '500', note: 'lunch', merchant: '', type: 'EXPENSE' }
 */

const KNOWN_MERCHANTS = new Set([
  'swiggy',
  'zomato',
  'amazon',
  'flipkart',
  'blinkit',
  'zepto',
  'instamart',
  'bigbasket',
  'uber',
  'ola',
  'rapido',
  'netflix',
  'spotify',
  'apple',
  'google',
  'starbucks',
  'myntra',
  'nykaa',
  'airtel',
  'jio',
  'bescom',
  'irctc',
  'bookmyshow',
  'dmart',
  'reliance',
  'hdfc',
  'icici',
  'sbi',
  'zerodha',
  'groww',
  'kuvera',
  'paytm',
  'phonepe',
]);

const SAVINGS_PREFIX = /^(save|saved|saving|savings|invest|sip|ppf|fd|rd)\b/i;

function titleCase(str) {
  return str
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function parseQuickAdd(rawInput) {
  if (typeof rawInput !== 'string') return null;
  let text = rawInput.trim();
  if (!text) return null;

  let type = 'EXPENSE';
  if (SAVINGS_PREFIX.test(text)) {
    type = 'SAVINGS';
    text = text.replace(SAVINGS_PREFIX, '').trim();
  }

  // Match an amount token like 350, ₹1,250.50, rs 499, 1200.00
  const amountRegex =
    /(?:^|\s)(?:₹|rs\.?\s*|inr\s*)?((?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d{1,2})?)(?=\s|$)/i;
  const amountMatch = amountRegex.exec(text);
  if (!amountMatch) return null;

  const numericAmount = parseFloat(amountMatch[1].replace(/,/g, ''));
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) return null;

  const remainder = `${text.slice(0, amountMatch.index)} ${text.slice(amountMatch.index + amountMatch[0].length)}`
    .replace(/\s+/g, ' ')
    .trim();

  let merchant = '';
  let noteTokens;

  // Explicit @merchant tag wins first
  const atMatch = /(?:^|\s)@([a-zA-Z0-9._-]+)/.exec(remainder);
  let cleaned = remainder;
  if (atMatch) {
    merchant = titleCase(atMatch[1].replace(/[._-]+/g, ' '));
    cleaned = `${remainder.slice(0, atMatch.index)} ${remainder.slice(atMatch.index + atMatch[0].length)}`
      .replace(/\s+/g, ' ')
      .trim();
  }

  const words = cleaned ? cleaned.split(/\s+/) : [];
  if (!merchant && words.length > 0) {
    // Check if any word matches a known merchant brand
    const knownIndex = words.findIndex((w) => KNOWN_MERCHANTS.has(w.toLowerCase()));
    if (knownIndex !== -1) {
      merchant = titleCase(words[knownIndex]);
      noteTokens = words.filter((_, i) => i !== knownIndex);
    } else if (words.length >= 2 && type === 'EXPENSE') {
      // Heuristic: "350 coffee starbucks" or "200 taxi metro" -> last word as merchant when 2+ words & preposition "at/on/from"
      const prepIdx = words.findIndex((w) => /^(at|from|on|via)$/i.test(w));
      if (prepIdx !== -1 && prepIdx < words.length - 1) {
        merchant = titleCase(words.slice(prepIdx + 1).join(' '));
        noteTokens = words.slice(0, prepIdx);
      } else {
        noteTokens = words;
      }
    } else {
      noteTokens = words;
    }
  } else {
    noteTokens = words;
  }

  return {
    amount: String(numericAmount),
    type,
    merchant,
    note: noteTokens.join(' ').trim(),
  };
}

export function filterCommands(query, commands) {
  if (!Array.isArray(commands)) return [];
  const q = (query || '').trim().toLowerCase();
  if (!q) return commands;

  return commands
    .map((cmd) => {
      const label = (cmd.label || '').toLowerCase();
      const keywords = (cmd.keywords || '').toLowerCase();
      const subtitle = (cmd.subtitle || '').toLowerCase();
      let score = 0;
      if (label === q) score = 100;
      else if (label.startsWith(q)) score = 80;
      else if (label.includes(q)) score = 60;
      else if (keywords.includes(q)) score = 45;
      else if (subtitle.includes(q)) score = 30;
      return { cmd, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.cmd);
}

export function openCommandPalette() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('open-command-palette'));
  }
}
