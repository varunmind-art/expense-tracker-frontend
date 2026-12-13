export const PENDING_SOURCE_META = {
  GMAIL_YESBANK: {
    label: 'YES BANK',
    badgeClass:
      'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200 glass:bg-sky-400/20 glass:text-sky-200 glass:border glass:border-sky-300/30',
  },
  GMAIL_ICICI: {
    label: 'ICICI Bank',
    badgeClass:
      'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-200 glass:bg-orange-400/20 glass:text-orange-200 glass:border glass:border-orange-300/30',
  },
  GMAIL_AMAZONPAY: {
    label: 'Amazon Pay',
    badgeClass:
      'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 glass:bg-amber-400/20 glass:text-amber-200 glass:border glass:border-amber-300/30',
  },
  GMAIL_HDFC: {
    label: 'HDFC Bank',
    badgeClass:
      'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-200 glass:bg-indigo-400/20 glass:text-indigo-200 glass:border glass:border-indigo-300/30',
  },
  GMAIL_AXIS: {
    label: 'Axis Bank',
    badgeClass:
      'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200 glass:bg-rose-400/20 glass:text-rose-200 glass:border glass:border-rose-300/30',
  },
  GMAIL_SBI: {
    label: 'SBI',
    badgeClass:
      'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-200 glass:bg-cyan-400/20 glass:text-cyan-200 glass:border glass:border-cyan-300/30',
  },
  GMAIL_UNIONBANK: {
    label: 'Union Bank',
    badgeClass:
      'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-200 glass:bg-teal-400/20 glass:text-teal-200 glass:border glass:border-teal-300/30',
  },
  GMAIL_BANK: {
    label: 'Bank Alert',
    badgeClass:
      'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 glass:bg-white/15 glass:text-slate-100 glass:border glass:border-white/25',
  },
};

export const getPendingSourceMeta = (source) => {
  const key = String(source || '').toUpperCase();
  if (PENDING_SOURCE_META[key]) return PENDING_SOURCE_META[key];
  if (key.startsWith('GMAIL_')) {
    const clean = key.replace(/^GMAIL_/, '').replace(/_/g, ' ');
    return {
      label: clean.charAt(0) + clean.slice(1).toLowerCase(),
      badgeClass: PENDING_SOURCE_META.GMAIL_BANK.badgeClass,
    };
  }
  return {
    label: key || 'Gmail',
    badgeClass: PENDING_SOURCE_META.GMAIL_BANK.badgeClass,
  };
};

export const getPendingSourceCounts = (items = []) => {
  const counts = new Map();
  for (const item of items) {
    const key = String(item?.source || 'GMAIL_BANK').toUpperCase();
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([source, count]) => ({
      source,
      label: getPendingSourceMeta(source).label,
      count,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
};

export const inferPendingDefaults = (items = [], accounts = [], loans = []) => {
  const modeMap = {};
  const accountMap = {};
  const targetMap = {};
  const loanMap = {};

  for (const item of items) {
    const note = String(item?.note || '');
    const hintMatch = note.match(/·\s*(UPI|CARD|DEBIT_CARD|BANK_TRANSFER|WALLET)\b/i);
    if (hintMatch) {
      modeMap[item.id] = hintMatch[1].toUpperCase();
    } else if (item?.source === 'GMAIL_YESBANK') {
      modeMap[item.id] = 'CARD';
    } else if (item?.source === 'GMAIL_AMAZONPAY') {
      modeMap[item.id] = 'WALLET';
    }

    const digitsMatch = note.match(/••(\d{3,4})\b/);
    if (digitsMatch) {
      const digits = digitsMatch[1];
      let matched = accounts.find((a) => String(a.last4 || '').trim() === digits);
      if (!matched && digits.length === 3) {
        const suffixMatches = accounts.filter((a) => String(a.last4 || '').trim().endsWith(digits));
        if (suffixMatches.length === 1) {
          matched = suffixMatches[0];
        }
      }
      if (matched) accountMap[item.id] = matched.id;
    }

    if (item?.emiSuggestion && loans.length > 0) {
      targetMap[item.id] = 'LOAN';
      loanMap[item.id] = item.emiSuggestion.suggestedLoanId || loans[0]?.id || '';
    } else {
      targetMap[item.id] = 'EXPENSE';
    }
  }

  return { modeMap, accountMap, targetMap, loanMap };
};
