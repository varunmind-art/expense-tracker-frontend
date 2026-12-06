/**
 * Pure paise-exact payment method & funding account breakdown analytics for Dashboard.
 */
import { buildPaymentModeMap, resolveModeDisplay } from './paymentModes.js';

export const PAYMENT_CHANNEL_META = Object.freeze({
  UPI: {
    label: 'UPI',
    shortLabel: 'UPI',
    icon: '⚡',
    color: '#38bdf8', // sky-400
    classicColor: '#2563eb',
    isDigital: true,
  },
  CARD: {
    label: 'Credit Card',
    shortLabel: 'Credit Card',
    icon: '💳',
    color: '#a78bfa', // violet-400
    classicColor: '#7c3aed',
    isDigital: true,
  },
  DEBIT_CARD: {
    label: 'Debit Card',
    shortLabel: 'Debit Card',
    icon: '🏧',
    color: '#34d399', // emerald-400
    classicColor: '#16a34a',
    isDigital: true,
  },
  BANK_TRANSFER: {
    label: 'Bank Transfer',
    shortLabel: 'Bank Transfer',
    icon: '🏦',
    color: '#60a5fa', // blue-400
    classicColor: '#0284c7',
    isDigital: true,
  },
  WALLET: {
    label: 'Wallet',
    shortLabel: 'Wallet',
    icon: '👛',
    color: '#f472b6', // pink-400
    classicColor: '#db2777',
    isDigital: true,
  },
  CASH: {
    label: 'Cash',
    shortLabel: 'Cash',
    icon: '💵',
    color: '#fbbf24', // amber-400
    classicColor: '#d97706',
    isDigital: false,
  },
  OTHER: {
    label: 'Other',
    shortLabel: 'Other',
    icon: '🧾',
    color: '#2dd4bf', // teal-400
    classicColor: '#0d9488',
    isDigital: true,
  },
  UNSPECIFIED: {
    label: 'Unspecified',
    shortLabel: 'Unspecified',
    icon: '•',
    color: '#94a3b8', // slate-400
    classicColor: '#6b7280',
    isDigital: false,
  },
});

const ACCOUNT_PALETTE = [
  { color: '#38bdf8', classicColor: '#2563eb' },
  { color: '#a78bfa', classicColor: '#7c3aed' },
  { color: '#34d399', classicColor: '#16a34a' },
  { color: '#f472b6', classicColor: '#db2777' },
  { color: '#fbbf24', classicColor: '#d97706' },
  { color: '#2dd4bf', classicColor: '#0d9488' },
  { color: '#fb7185', classicColor: '#e11d48' },
];

export function getChannelMeta(code, paymentModes = null) {
  if (!code) return PAYMENT_CHANNEL_META.UNSPECIFIED;
  if (paymentModes) {
    return resolveModeDisplay(code, paymentModes);
  }
  return PAYMENT_CHANNEL_META[code] || resolveModeDisplay(code);
}

/**
 * Compute payment method or funding account breakdown from expense records.
 *
 * @param {Array} expenses - Expenses in the active period
 * @param {Array} accounts - User's funding accounts ({ id, name, type, institution, last4 })
 * @param {'channel'|'account'} mode - Grouping dimension
 * @param {Array} [paymentModes] - Optional user-configured payment modes
 */
export function computePaymentBreakdown(expenses = [], accounts = [], mode = 'channel', paymentModes = null) {
  const rows = Array.isArray(expenses) ? expenses : [];
  const accountMap = new Map((Array.isArray(accounts) ? accounts : []).map((a) => [a.id, a]));
  const modeMap = buildPaymentModeMap(paymentModes);

  const buckets = new Map();
  let totalPaise = 0;
  let taggedCount = 0;
  let digitalPaise = 0;
  let cashPaise = 0;
  let creditCardPaise = 0;

  for (const row of rows) {
    if (!row) continue;
    const paise = Math.round(Number(row.amount || 0) * 100);
    if (!Number.isFinite(paise) || paise <= 0) continue;

    totalPaise += paise;

    const channel = row.paymentChannel || '';
    const account = row.accountId ? accountMap.get(row.accountId) : null;
    const isTagged = mode === 'account' ? Boolean(row.accountId) : Boolean(channel);
    if (isTagged) taggedCount += 1;

    // Digital vs cash & credit card analytics always reflect the underlying transaction
    if (channel) {
      const channelMeta = resolveModeDisplay(channel, modeMap);
      if (channelMeta.isDigital === false) {
        cashPaise += paise;
      } else {
        digitalPaise += paise;
      }
    }

    if (channel === 'CARD' || account?.type === 'CREDIT_CARD') {
      creditCardPaise += paise;
    }

    const key = mode === 'account' ? (row.accountId || 'UNSPECIFIED') : (channel || 'UNSPECIFIED');

    let bucket = buckets.get(key);
    if (!bucket) {
      if (mode === 'account') {
        if (key === 'UNSPECIFIED') {
          bucket = {
            key: 'UNSPECIFIED',
            rawKey: '',
            label: 'Unspecified',
            sublabel: 'No account linked',
            icon: '•',
            accountType: null,
            paise: 0,
            count: 0,
            maxPaise: 0,
          };
        } else {
          const isCard = account?.type === 'CREDIT_CARD';
          bucket = {
            key,
            rawKey: key,
            label: account?.name || 'Unknown account',
            sublabel: isCard
              ? `Credit card${account?.last4 ? ` · ••${account.last4}` : ''}`
              : `Bank${account?.institution ? ` · ${account.institution}` : ''}`,
            icon: isCard ? '💳' : '🏦',
            accountType: account?.type || null,
            paise: 0,
            count: 0,
            maxPaise: 0,
          };
        }
      } else {
        const meta = resolveModeDisplay(channel, modeMap);
        bucket = {
          key,
          rawKey: channel,
          label: meta.label,
          sublabel: null,
          icon: meta.icon,
          color: meta.color,
          classicColor: meta.classicColor,
          accountType: null,
          paise: 0,
          count: 0,
          maxPaise: 0,
        };
      }
      buckets.set(key, bucket);
    }

    bucket.paise += paise;
    bucket.count += 1;
    if (paise > bucket.maxPaise) bucket.maxPaise = paise;
  }

  const sorted = [...buckets.values()].sort((a, b) => {
    // Keep Unspecified at the bottom if equal or generally by spend descending
    if (b.paise !== a.paise) return b.paise - a.paise;
    return b.count - a.count;
  });

  const items = sorted.map((bucket, idx) => {
    const palette =
      mode === 'account'
        ? bucket.key === 'UNSPECIFIED'
          ? PAYMENT_CHANNEL_META.UNSPECIFIED
          : ACCOUNT_PALETTE[idx % ACCOUNT_PALETTE.length]
        : bucket;

    return {
      key: bucket.key,
      rawKey: bucket.rawKey,
      label: bucket.label,
      sublabel: bucket.sublabel,
      icon: bucket.icon,
      accountType: bucket.accountType,
      color: palette.color,
      classicColor: palette.classicColor,
      paise: bucket.paise,
      amount: bucket.paise / 100,
      count: bucket.count,
      sharePct: totalPaise > 0 ? (bucket.paise / totalPaise) * 100 : 0,
      avgTicket: bucket.count > 0 ? bucket.paise / 100 / bucket.count : 0,
      maxTicket: bucket.maxPaise / 100,
    };
  });

  const taggedItems = items.filter((item) => item.key !== 'UNSPECIFIED');
  const topMethod = taggedItems[0] || items[0] || null;
  const mostFrequent =
    [...(taggedItems.length > 0 ? taggedItems : items)].sort(
      (a, b) => b.count - a.count || b.paise - a.paise
    )[0] || null;

  const totalCount = rows.filter((r) => r && Number(r.amount || 0) > 0).length;
  const classifiedPaise = digitalPaise + cashPaise;

  return {
    mode,
    items,
    totalPaise,
    totalAmount: totalPaise / 100,
    totalCount,
    taggedCount,
    taggedPct: totalCount > 0 ? (taggedCount / totalCount) * 100 : 0,
    topMethod,
    mostFrequent,
    creditCardAmount: creditCardPaise / 100,
    creditCardSharePct: totalPaise > 0 ? (creditCardPaise / totalPaise) * 100 : 0,
    digitalSharePct: classifiedPaise > 0 ? (digitalPaise / classifiedPaise) * 100 : null,
  };
}
