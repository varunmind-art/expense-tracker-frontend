/**
 * Pure helpers for Phase 3 UI:
 * AI Finance Copilot ("Ask Your Money"), Net Worth & Assets (CAS PDF),
 * and Quick Natural-Language Entry.
 */

export const ASSET_TYPE_META = Object.freeze({
  MUTUAL_FUND: { label: 'Mutual Funds', icon: '📈', color: '#10b981' },
  STOCK: { label: 'Stocks & Equity', icon: '📊', color: '#38bdf8' },
  EPF: { label: 'EPF / VPF', icon: '🏛️', color: '#8b5cf6' },
  PPF: { label: 'PPF / NPS', icon: '🛡️', color: '#6366f1' },
  FD: { label: 'Fixed Deposits', icon: '🏦', color: '#f59e0b' },
  GOLD: { label: 'Gold / SGB', icon: '🪙', color: '#eab308' },
  REAL_ESTATE: { label: 'Real Estate', icon: '🏠', color: '#ec4899' },
  BANK_BALANCE: { label: 'Bank & Cash', icon: '💵', color: '#14b8a6' },
  OTHER: { label: 'Other Assets', icon: '💼', color: '#94a3b8' },
});

export function formatCompactInr(val) {
  const num = Number(val || 0);
  if (!Number.isFinite(num)) return '₹0';
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(2)}Cr`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(2)}L`;
  return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
}

/**
 * Splits `**bold**` segments cleanly so markdown-lite text renders via React JSX
 * without any HTML injection.
 */
export function renderMarkdownBoldSegments(text) {
  if (typeof text !== 'string' || !text) return [];
  const parts = [];
  const re = /\*\*([^*]+)\*\*/g;
  let lastIdx = 0;
  let match;
  while ((match = re.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push({ text: text.slice(lastIdx, match.index), bold: false });
    }
    parts.push({ text: match[1], bold: true });
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < text.length) {
    parts.push({ text: text.slice(lastIdx), bold: false });
  }
  return parts;
}

export function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}
