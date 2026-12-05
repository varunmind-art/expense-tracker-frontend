import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../../api/client';
import { formatIndianCurrency } from '../../utils/helpers';
import { useTheme } from '../../context/ThemeContext';
import { getChartTheme, GLASS_EXPENSE_COLORS } from '../../utils/chartTheme';

// eslint-disable-next-line react-refresh/only-export-components
export const PAYMENT_MODE_LABELS = {
  UPI: 'UPI',
  CARD: 'Credit Card (direct)',
  DEBIT_CARD: 'Debit Card',
  BANK_TRANSFER: 'Bank Transfer',
  CASH: 'Cash',
  WALLET: 'Wallet',
  OTHER: 'Other',
};

const modeLabel = (code) => PAYMENT_MODE_LABELS[code] || 'Unspecified';
const CHART_COLORS = ['#2563eb', '#16a34a', '#f59e0b', '#dc2626', '#7c3aed', '#0891b2', '#6b7280'];

/** Groups rows into {key, label, paise, count}. */
const groupBy = (rows, keyOf, labelOf) => {
  const map = new Map();
  for (const row of rows) {
    const key = keyOf(row) || '';
    const bucket = map.get(key) || { key, label: labelOf(key), paise: 0, count: 0 };
    // Exact paise arithmetic: never sum rupee floats.
    bucket.paise += Math.round(Number(row.amount || 0) * 100);
    bucket.count += 1;
    map.set(key, bucket);
  }
  return [...map.values()].sort((a, b) => b.paise - a.paise);
};

const monthlyFor = (rows, keyOf, key) => {
  const map = new Map();
  for (const row of rows) {
    if ((keyOf(row) || '') !== key) continue;
    const date = new Date(row.date);
    const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    map.set(month, (map.get(month) || 0) + Math.round(Number(row.amount || 0) * 100));
  }
  return map;
};

const Stat = ({ label, value, hint }) => (
  <div className="glass-surface p-4 glass:p-5">
    <p className="text-xs text-gray-500 dark:text-gray-400 glass:uppercase glass:tracking-wider glass:font-semibold glass:text-glass-on-surface-variant">
      {label}
    </p>
    <p className="text-xl font-bold text-gray-800 dark:text-white glass:text-white tabular-nums mt-0.5">
      {value}
    </p>
    {hint ? (
      <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-0.5 tabular-nums">
        {hint}
      </p>
    ) : null}
  </div>
);

/**
 * Payment Insights — two views over the SAME filtered dataset.
 *
 * The mode view and the account view describe the same expenses by different
 * classifications, so their totals are shown side by side and never added.
 */
const PaymentInsights = ({ expenses, accounts, onEdit }) => {
  const { isGlass, darkMode, glassPalette } = useTheme();
  const chartTheme = getChartTheme({ isGlass, darkMode, glassPalette });
  const seriesColors = isGlass ? GLASS_EXPENSE_COLORS : CHART_COLORS;
  const [view, setView] = useState('mode');
  const [paymentAccounts, setPaymentAccounts] = useState([]);

  useEffect(() => {
    api
      .get('/payment-accounts')
      .then((res) => setPaymentAccounts(res.data?.accounts || []))
      .catch(() => setPaymentAccounts([]));
  }, []);

  const accountName = useMemo(() => {
    const map = new Map(accounts.map((a) => [a.id, a.name]));
    return (id) => (id ? map.get(id) || 'Unknown account' : 'Unspecified');
  }, [accounts]);

  const keyOf = useCallback(
    (row) => (view === 'mode' ? row.paymentChannel || '' : row.accountId || ''),
    [view]
  );
  const labelOf = useCallback(
    (key) => (view === 'mode' ? modeLabel(key) : accountName(key)),
    [view, accountName]
  );

  const groups = useMemo(() => groupBy(expenses, keyOf, labelOf), [expenses, keyOf, labelOf]);
  const totalPaise = useMemo(
    () => expenses.reduce((sum, row) => sum + Math.round(Number(row.amount || 0) * 100), 0),
    [expenses]
  );

  const distribution = groups.map((g) => ({
    name: g.label,
    amount: g.paise / 100,
    count: g.count,
    share: totalPaise > 0 ? (g.paise / totalPaise) * 100 : 0,
    average: g.count > 0 ? g.paise / 100 / g.count : 0,
  }));

  // Monthly trend, one line per group (top four keep the chart readable).
  const trend = useMemo(() => {
    const top = groups.slice(0, 4);
    const months = new Set();
    expenses.forEach((row) => {
      const d = new Date(row.date);
      months.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    });
    const ordered = [...months].sort();
    return ordered.map((month) => {
      const point = { month };
      for (const group of top) {
        const series = monthlyFor(expenses, keyOf, group.key);
        point[group.label] = (series.get(month) || 0) / 100;
      }
      return point;
    });
  }, [expenses, groups, keyOf]);

  const cardAccounts = paymentAccounts.filter((a) => a.type === 'CREDIT_CARD');
  const bankTotalPaise = groups
    .filter((g) => accounts.find((a) => a.id === g.key)?.type === 'BANK')
    .reduce((sum, g) => sum + g.paise, 0);
  const cardTotalPaise = groups
    .filter((g) => accounts.find((a) => a.id === g.key)?.type === 'CREDIT_CARD')
    .reduce((sum, g) => sum + g.paise, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border dark:border-gray-700 glass:border-white/20 glass:bg-white/5 glass:rounded-xl overflow-hidden">
          {['mode', 'account'].map((option) => (
            <button
              key={option}
              onClick={() => setView(option)}
              className={`px-4 py-2 text-sm font-medium transition ${
                view === option
                  ? 'bg-blue-600 text-white glass:bg-white glass:text-[#2f3131]'
                  : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 glass:bg-transparent glass:text-white/80 glass:hover:bg-white/10 glass:hover:text-white'
              }`}
            >
              {option === 'mode' ? 'By Payment Mode' : 'By Funding Account'}
            </button>
          ))}
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
          Both views describe the same {expenses.length} transactions — their totals are not added together.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Total spending" value={formatIndianCurrency(totalPaise / 100)} hint={`${expenses.length} transactions`} />
        <Stat label="Groups" value={groups.length} hint={view === 'mode' ? 'payment modes' : 'funding accounts'} />
        <Stat
          label="Largest group"
          value={groups.length ? groups[0].label : '—'}
          hint={groups.length ? formatIndianCurrency(groups[0].paise / 100) : 'no spending'}
        />
        <Stat
          label={view === 'account' ? 'Card vs bank' : 'Top mode share'}
          value={
            view === 'account'
              ? `${formatIndianCurrency(cardTotalPaise / 100)} / ${formatIndianCurrency(bankTotalPaise / 100)}`
              : `${(distribution[0]?.share || 0).toFixed(1)}%`
          }
          hint={view === 'account' ? 'card / bank' : distribution[0]?.name || '—'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-surface p-4 glass:p-5">
          <h3 className="font-semibold text-gray-800 dark:text-white glass:text-white glass-text-shadow mb-3">
            {view === 'mode' ? 'Spending by payment mode' : 'Spending by funding account'}
          </h3>
          {distribution.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
              No transactions match the current filters.
            </p>
          ) : (
            <div style={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={distribution} layout="vertical" margin={{ left: 8, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} horizontal={false} />
                  <XAxis
                    type="number"
                    stroke={chartTheme.axisStroke}
                    tick={{ fill: chartTheme.tickFill, fontSize: 12 }}
                    tickFormatter={(v) => `₹${Math.round(v)}`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={130}
                    stroke={chartTheme.axisStroke}
                    tick={{ fill: chartTheme.tickFill, fontSize: 11 }}
                  />
                  <Tooltip
                    formatter={(value) => formatIndianCurrency(value)}
                    contentStyle={chartTheme.tooltipStyle}
                    itemStyle={chartTheme.tooltipItemStyle}
                    labelStyle={chartTheme.tooltipLabelStyle}
                  />
                  <Bar dataKey="amount" radius={[0, 6, 6, 0]}>
                    {distribution.map((entry, index) => (
                      <Cell key={entry.name} fill={seriesColors[index % seriesColors.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="glass-surface p-4 glass:p-5">
          <h3 className="font-semibold text-gray-800 dark:text-white glass:text-white glass-text-shadow mb-3">
            Monthly trend
          </h3>
          {trend.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
              No transactions match the current filters.
            </p>
          ) : (
            <div style={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trend} margin={{ left: 0, right: 12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} />
                  <XAxis
                    dataKey="month"
                    stroke={chartTheme.axisStroke}
                    tick={{ fill: chartTheme.tickFill, fontSize: 11 }}
                  />
                  <YAxis
                    stroke={chartTheme.axisStroke}
                    tick={{ fill: chartTheme.tickFill, fontSize: 11 }}
                    tickFormatter={(v) => `₹${Math.round(v)}`}
                    width={56}
                  />
                  <Tooltip
                    formatter={(value) => formatIndianCurrency(value)}
                    contentStyle={chartTheme.tooltipStyle}
                    itemStyle={chartTheme.tooltipItemStyle}
                    labelStyle={chartTheme.tooltipLabelStyle}
                  />
                  <Legend wrapperStyle={{ color: chartTheme.legendColor, fontSize: 11 }} />
                  {groups.slice(0, 4).map((group, index) => (
                    <Line
                      key={group.key || 'unspecified'}
                      type="monotone"
                      dataKey={group.label}
                      stroke={seriesColors[index % seriesColors.length]}
                      strokeWidth={2}
                      dot={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="glass-surface-dense overflow-hidden">
        <div className="px-4 py-3 border-b dark:border-gray-700 glass:border-white/15">
          <h3 className="font-semibold text-gray-800 dark:text-white glass:text-white">
            {view === 'mode' ? 'By payment mode' : 'By funding account'}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="glass-table-head">
              <tr>
                <th className="px-4 py-2 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">
                  {view === 'mode' ? 'Payment mode' : 'Funding account'}
                </th>
                <th className="px-4 py-2 text-right text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Total</th>
                <th className="px-4 py-2 text-right text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Transactions</th>
                <th className="px-4 py-2 text-right text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Share</th>
                <th className="px-4 py-2 text-right text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Average</th>
              </tr>
            </thead>
            <tbody className="glass-table-body">
              {groups.map((group) => (
                <tr key={group.key || 'none'}>
                  <td className="px-4 py-2 text-sm text-gray-700 dark:text-gray-200 glass:text-glass-on-surface">{group.label}</td>
                  <td className="px-4 py-2 text-sm text-right font-medium text-gray-800 dark:text-white glass:text-white tabular-nums">
                    {formatIndianCurrency(group.paise / 100)}
                  </td>
                  <td className="px-4 py-2 text-sm text-right text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant tabular-nums">{group.count}</td>
                  <td className="px-4 py-2 text-sm text-right text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant tabular-nums">
                    {totalPaise > 0 ? ((group.paise / totalPaise) * 100).toFixed(1) : '0.0'}%
                  </td>
                  <td className="px-4 py-2 text-sm text-right text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant tabular-nums">
                    {formatIndianCurrency(group.paise / 100 / group.count)}
                  </td>
                </tr>
              ))}
              {groups.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                    Nothing to show.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {cardAccounts.length > 0 && (
        <div className="glass-surface p-4 glass:p-5">
          <h3 className="font-semibold text-gray-800 dark:text-white glass:text-white mb-2">Credit cards</h3>
          <ul className="divide-y divide-gray-100 dark:divide-gray-700 glass:divide-white/10">
            {cardAccounts.map((card) => (
              <li key={card.id} className="py-2 flex flex-wrap justify-between gap-2 text-sm">
                <span className="text-gray-700 dark:text-gray-200 glass:text-glass-on-surface font-medium">{card.name}</span>
                <span className="text-gray-800 dark:text-gray-100 glass:text-white tabular-nums">
                  tracked {formatIndianCurrency(card.trackedSpending)}
                  {card.statementDue != null
                    ? ` · statement due ${formatIndianCurrency(card.statementDue)}`
                    : ' · no statement entered'}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-2">
            Tracked card spending from this app — not the bank&apos;s confirmed balance. Bill payments are
            recorded as account settlements and never counted as spending.
          </p>
        </div>
      )}

      <div className="glass-surface-dense overflow-hidden">
        <div className="px-4 py-3 border-b dark:border-gray-700 glass:border-white/15">
          <h3 className="font-semibold text-gray-800 dark:text-white glass:text-white">Transactions</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="glass-table-head">
              <tr>
                <th className="px-3 py-2 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Date</th>
                <th className="px-3 py-2 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Merchant</th>
                <th className="px-3 py-2 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Category</th>
                <th className="px-3 py-2 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Mode</th>
                <th className="px-3 py-2 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Account</th>
                <th className="px-3 py-2 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Source</th>
                <th className="px-3 py-2 text-right text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Amount</th>
                <th className="px-3 py-2 text-center text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Action</th>
              </tr>
            </thead>
            <tbody className="glass-table-body">
              {expenses.map((row) => (
                <tr key={row.id}>
                  <td className="px-3 py-2 text-sm text-gray-700 dark:text-gray-300 glass:text-glass-on-surface tabular-nums">{new Date(row.date).toLocaleDateString('en-IN')}</td>
                  <td className="px-3 py-2 text-sm text-gray-700 dark:text-gray-200 glass:text-glass-on-surface">{row.merchant || '—'}</td>
                  <td className="px-3 py-2 text-sm text-gray-700 dark:text-gray-300 glass:text-glass-on-surface">{row.category?.name || '—'}</td>
                  <td className="px-3 py-2 text-sm text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">{modeLabel(row.paymentChannel)}</td>
                  <td className="px-3 py-2 text-sm text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">{accountName(row.accountId)}</td>
                  <td className="px-3 py-2 text-sm text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">{row.source || 'Manual'}</td>
                  <td className="px-3 py-2 text-sm text-right font-medium text-gray-800 dark:text-white glass:text-white tabular-nums">{formatIndianCurrency(row.amount)}</td>
                  <td className="px-3 py-2 text-center">
                    <button onClick={() => onEdit(row)} className="text-blue-600 dark:text-blue-400 glass:text-glass-secondary text-sm hover:underline">
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
              {expenses.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                    No transactions match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default PaymentInsights;
