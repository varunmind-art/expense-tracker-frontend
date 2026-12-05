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
  <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
    <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
    <p className="text-xl font-bold text-gray-800 dark:text-white">{value}</p>
    {hint ? <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{hint}</p> : null}
  </div>
);

/**
 * Payment Insights — two views over the SAME filtered dataset.
 *
 * The mode view and the account view describe the same expenses by different
 * classifications, so their totals are shown side by side and never added.
 */
const PaymentInsights = ({ expenses, accounts, onEdit }) => {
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
        <div className="inline-flex rounded-lg border dark:border-gray-700 overflow-hidden">
          {['mode', 'account'].map((option) => (
            <button
              key={option}
              onClick={() => setView(option)}
              className={`px-4 py-2 text-sm ${
                view === option
                  ? 'bg-blue-600 text-white'
                  : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300'
              }`}
            >
              {option === 'mode' ? 'By Payment Mode' : 'By Funding Account'}
            </button>
          ))}
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400">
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
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
          <h3 className="font-semibold text-gray-800 dark:text-white mb-3">
            {view === 'mode' ? 'Spending by payment mode' : 'Spending by funding account'}
          </h3>
          {distribution.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">No transactions match the current filters.</p>
          ) : (
            <div style={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={distribution} layout="vertical" margin={{ left: 8, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 12 }} tickFormatter={(v) => `₹${Math.round(v)}`} />
                  <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(value) => formatIndianCurrency(value)} />
                  <Bar dataKey="amount" radius={[0, 4, 4, 0]}>
                    {distribution.map((entry, index) => (
                      <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
          <h3 className="font-semibold text-gray-800 dark:text-white mb-3">Monthly trend</h3>
          {trend.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">No transactions match the current filters.</p>
          ) : (
            <div style={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trend} margin={{ left: 0, right: 12 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${Math.round(v)}`} width={56} />
                  <Tooltip formatter={(value) => formatIndianCurrency(value)} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  {groups.slice(0, 4).map((group, index) => (
                    <Line
                      key={group.key || 'unspecified'}
                      type="monotone"
                      dataKey={group.label}
                      stroke={CHART_COLORS[index % CHART_COLORS.length]}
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

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden">
        <div className="px-4 py-3 border-b dark:border-gray-700">
          <h3 className="font-semibold text-gray-800 dark:text-white">
            {view === 'mode' ? 'By payment mode' : 'By funding account'}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className="px-4 py-2 text-left text-sm font-semibold text-gray-700 dark:text-gray-300">
                  {view === 'mode' ? 'Payment mode' : 'Funding account'}
                </th>
                <th className="px-4 py-2 text-right text-sm font-semibold text-gray-700 dark:text-gray-300">Total</th>
                <th className="px-4 py-2 text-right text-sm font-semibold text-gray-700 dark:text-gray-300">Transactions</th>
                <th className="px-4 py-2 text-right text-sm font-semibold text-gray-700 dark:text-gray-300">Share</th>
                <th className="px-4 py-2 text-right text-sm font-semibold text-gray-700 dark:text-gray-300">Average</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {groups.map((group) => (
                <tr key={group.key || 'none'}>
                  <td className="px-4 py-2 text-sm text-gray-700 dark:text-gray-200">{group.label}</td>
                  <td className="px-4 py-2 text-sm text-right font-medium text-gray-800 dark:text-white">
                    {formatIndianCurrency(group.paise / 100)}
                  </td>
                  <td className="px-4 py-2 text-sm text-right text-gray-700 dark:text-gray-300">{group.count}</td>
                  <td className="px-4 py-2 text-sm text-right text-gray-700 dark:text-gray-300">
                    {totalPaise > 0 ? ((group.paise / totalPaise) * 100).toFixed(1) : '0.0'}%
                  </td>
                  <td className="px-4 py-2 text-sm text-right text-gray-700 dark:text-gray-300">
                    {formatIndianCurrency(group.paise / 100 / group.count)}
                  </td>
                </tr>
              ))}
              {groups.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                    Nothing to show.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {cardAccounts.length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
          <h3 className="font-semibold text-gray-800 dark:text-white mb-2">Credit cards</h3>
          <ul className="divide-y divide-gray-100 dark:divide-gray-700">
            {cardAccounts.map((card) => (
              <li key={card.id} className="py-2 flex flex-wrap justify-between gap-2 text-sm">
                <span className="text-gray-700 dark:text-gray-200">{card.name}</span>
                <span className="text-gray-800 dark:text-gray-100">
                  tracked {formatIndianCurrency(card.trackedSpending)}
                  {card.statementDue != null
                    ? ` · statement due ${formatIndianCurrency(card.statementDue)}`
                    : ' · no statement entered'}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
            Tracked card spending from this app — not the bank's confirmed balance. Bill payments are
            recorded as account settlements and never counted as spending.
          </p>
        </div>
      )}

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden">
        <div className="px-4 py-3 border-b dark:border-gray-700">
          <h3 className="font-semibold text-gray-800 dark:text-white">Transactions</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className="px-3 py-2 text-left text-sm font-semibold text-gray-700 dark:text-gray-300">Date</th>
                <th className="px-3 py-2 text-left text-sm font-semibold text-gray-700 dark:text-gray-300">Merchant</th>
                <th className="px-3 py-2 text-left text-sm font-semibold text-gray-700 dark:text-gray-300">Category</th>
                <th className="px-3 py-2 text-left text-sm font-semibold text-gray-700 dark:text-gray-300">Mode</th>
                <th className="px-3 py-2 text-left text-sm font-semibold text-gray-700 dark:text-gray-300">Account</th>
                <th className="px-3 py-2 text-left text-sm font-semibold text-gray-700 dark:text-gray-300">Source</th>
                <th className="px-3 py-2 text-right text-sm font-semibold text-gray-700 dark:text-gray-300">Amount</th>
                <th className="px-3 py-2 text-center text-sm font-semibold text-gray-700 dark:text-gray-300">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {expenses.map((row) => (
                <tr key={row.id}>
                  <td className="px-3 py-2 text-sm text-gray-700 dark:text-gray-300">{new Date(row.date).toLocaleDateString('en-IN')}</td>
                  <td className="px-3 py-2 text-sm text-gray-700 dark:text-gray-200">{row.merchant || '—'}</td>
                  <td className="px-3 py-2 text-sm text-gray-700 dark:text-gray-300">{row.category?.name || '—'}</td>
                  <td className="px-3 py-2 text-sm text-gray-700 dark:text-gray-300">{modeLabel(row.paymentChannel)}</td>
                  <td className="px-3 py-2 text-sm text-gray-700 dark:text-gray-300">{accountName(row.accountId)}</td>
                  <td className="px-3 py-2 text-sm text-gray-700 dark:text-gray-300">{row.source || 'Manual'}</td>
                  <td className="px-3 py-2 text-sm text-right font-medium text-gray-800 dark:text-white">{formatIndianCurrency(row.amount)}</td>
                  <td className="px-3 py-2 text-center">
                    <button onClick={() => onEdit(row)} className="text-blue-600 dark:text-blue-400 text-sm hover:underline">
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
              {expenses.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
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
