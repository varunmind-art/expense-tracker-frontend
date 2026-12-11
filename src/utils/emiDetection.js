/**
 * Client-side EMI detection and active-loan suggestion helpers.
 * Mirrors backend `src/lib/emiMatcher.js` for instant hints in Expenses & Pending UI.
 */

const EMI_PATTERNS = [
  /\bemi\b/i,
  /\b(?:home|car|auto|personal|education|gold|bike|two[- ]?wheeler|property|mortgage|housing|consumer)\s+loan\b/i,
  /\bloan\s*(?:emi|repayment|installment|instalment|a\/c|acct|account|debit|recovery|payment)\b/i,
  /\b(?:nach|ecs|e-?mandate|auto[- ]?debit|si\s+debit)\b[\s\S]{0,60}\b(?:loan|emi|hfc|housing|finance|finserv|capital|bank)\b/i,
  /\b(?:loan|emi|hfc|housing|finance|finserv|capital)\b[\s\S]{0,60}\b(?:nach|ecs|e-?mandate|auto[- ]?debit|si\s+debit)\b/i,
  /\b(?:lic\s*housing|hdfc\s*ltd|pnb\s*housing|bajaj\s*fin(?:serv|ance)|tata\s*capital|aditya\s*birla\s*finance|indiabulls\s*housing|icici\s*home\s*finance|sbi\s*home\s*loan|axis\s*finance|idfc\s*first\s*loan)\b/i,
];

const STOP_TOKENS = new Set([
  'loan',
  'bank',
  'india',
  'ltd',
  'limited',
  'private',
  'pvt',
  'home',
  'car',
  'personal',
  'auto',
  'housing',
  'finance',
  'emi',
  'the',
  'and',
  'for',
  'from',
]);

const BANK_ALIASES = {
  sbi: ['state', 'bank', 'sbi'],
  'state bank': ['sbi', 'state'],
  hdfc: ['hdfc'],
  icici: ['icici'],
  axis: ['axis'],
  kotak: ['kotak'],
  bajaj: ['bajaj', 'finserv'],
  lic: ['lic', 'lichfl'],
  pnb: ['pnb', 'punjab'],
  bob: ['bob', 'baroda'],
  idfc: ['idfc'],
  yes: ['yes', 'yesbank'],
};

function tokenize(text) {
  const clean = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim();
  if (!clean) return new Set();

  const out = new Set();
  for (const word of clean.split(/\s+/)) {
    if (word.length < 2 || STOP_TOKENS.has(word)) continue;
    out.add(word);
    if (BANK_ALIASES[word]) {
      for (const alias of BANK_ALIASES[word]) {
        if (!STOP_TOKENS.has(alias)) out.add(alias);
      }
    }
  }
  for (const [phrase, aliases] of Object.entries(BANK_ALIASES)) {
    if (phrase.includes(' ') && clean.includes(phrase)) {
      for (const alias of aliases) {
        if (!STOP_TOKENS.has(alias)) out.add(alias);
      }
    }
  }
  return out;
}

export function isLikelyEmiText({ merchant, note, categoryName } = {}) {
  const combined = [merchant, note, categoryName]
    .filter((v) => typeof v === 'string' && v.trim().length > 0)
    .join(' ')
    .trim();
  if (!combined) return false;
  return EMI_PATTERNS.some((re) => re.test(combined));
}

export function suggestLoanForTransaction({
  amount,
  merchant,
  note,
  accountId,
  loans = [],
} = {}) {
  const activeLoans = Array.isArray(loans)
    ? loans.filter((l) => l && l.isActive !== false)
    : [];
  if (activeLoans.length === 0) return null;

  const numAmount = Number(amount);
  const txTokens = tokenize([merchant, note].filter(Boolean).join(' '));
  let best = null;

  for (const loan of activeLoans) {
    let score = 0;
    const emi = loan.emiAmount !== null && loan.emiAmount !== undefined ? Number(loan.emiAmount) : null;
    if (Number.isFinite(numAmount) && numAmount > 0 && emi !== null && Number.isFinite(emi) && emi > 0) {
      const diff = Math.abs(numAmount - emi);
      if (diff <= 5) score += 60;
      else if (diff <= Math.max(100, emi * 0.02)) score += 40;
    }

    const loanTokens = tokenize([loan.lender, loan.name].filter(Boolean).join(' '));
    for (const tok of loanTokens) {
      if (txTokens.has(tok)) {
        score += 30;
        break;
      }
    }

    if (accountId && loan.paymentAccountId && accountId === loan.paymentAccountId) {
      score += 15;
    }

    if (!best || score > best.score) {
      best = { loanId: loan.id, loanName: loan.name, score };
    }
  }

  if (best && best.score >= 30) return best;
  if (activeLoans.length === 1) {
    return { loanId: activeLoans[0].id, loanName: activeLoans[0].name, score: 20 };
  }
  return null;
}
