import { useState, useEffect } from 'react';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { formatIndianCurrency } from '../../utils/helpers';
import { getWatchlistTone } from '../../utils/phase2';

const WatchlistWidget = ({ month, categories = [] }) => {
  const [watchlists, setWatchlists] = useState([]);
  const [tags, setTags] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [form, setForm] = useState({
    name: '',
    targetType: 'MERCHANT',
    merchantName: '',
    categoryId: '',
    tagId: '',
    monthlyCap: '',
    alertPercent: '80',
  });

  useEffect(() => {
    let cancelled = false;
    const qs = month ? `?month=${encodeURIComponent(month)}` : '';
    Promise.all([
      api.get(`/watchlists${qs}`),
      api.get('/tags').catch(() => ({ data: [] })),
    ])
      .then(([wlRes, tagRes]) => {
        if (cancelled) return;
        setWatchlists(wlRes.data?.watchlists || []);
        setTags(tagRes.data || []);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => { cancelled = true; };
  }, [month, reloadNonce]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.monthlyCap || Number(form.monthlyCap) <= 0) {
      toast.error('Enter a watchlist name and valid monthly cap.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/watchlists', {
        name: form.name.trim(),
        targetType: form.targetType,
        merchantName: form.targetType === 'MERCHANT' ? form.merchantName.trim() : undefined,
        categoryId: form.targetType === 'CATEGORY' ? form.categoryId : undefined,
        tagId: form.targetType === 'TAG' ? form.tagId : undefined,
        monthlyCap: Number(form.monthlyCap),
        alertPercent: Number(form.alertPercent || 80),
      });
      toast.success('Watchlist added');
      setForm({
        name: '',
        targetType: 'MERCHANT',
        merchantName: '',
        categoryId: '',
        tagId: '',
        monthlyCap: '',
        alertPercent: '80',
      });
      setShowAdd(false);
      setReloadNonce((n) => n + 1);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to add watchlist');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/watchlists/${id}`);
      setWatchlists((prev) => prev.filter((w) => w.id !== id));
      toast.success('Watchlist removed');
    } catch {
      toast.error('Failed to remove watchlist');
    }
  };

  const expenseCategories = categories.filter((c) => (c.type || 'EXPENSE') === 'EXPENSE');

  return (
    <div className="glass-surface p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white flex items-center gap-2">
            <span aria-hidden="true">🎯</span>
            <span>Spending Watchlists</span>
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-0.5">
            Soft monthly caps on merchants, categories, or #tags ({month || 'this month'})
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((prev) => !prev)}
          className="px-3 py-1.5 text-xs font-medium glass-btn-ghost"
        >
          {showAdd ? 'Close' : '+ New Watchlist'}
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleCreate} className="glass-subcard p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div className="lg:col-span-2">
            <label className="block text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1">
              Watchlist Name
            </label>
            <input
              type="text"
              placeholder="e.g. Zomato & Swiggy Cap"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-1.5 text-sm glass-input"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1">
              Track By
            </label>
            <select
              value={form.targetType}
              onChange={(e) => setForm({ ...form, targetType: e.target.value })}
              className="w-full px-3 py-1.5 text-sm glass-input"
            >
              <option value="MERCHANT">Merchant</option>
              <option value="CATEGORY">Category</option>
              <option value="TAG">#Tag</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1">
              Target
            </label>
            {form.targetType === 'MERCHANT' ? (
              <input
                type="text"
                placeholder="e.g. Swiggy"
                value={form.merchantName}
                onChange={(e) => setForm({ ...form, merchantName: e.target.value })}
                className="w-full px-3 py-1.5 text-sm glass-input"
                required
              />
            ) : form.targetType === 'CATEGORY' ? (
              <select
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                className="w-full px-3 py-1.5 text-sm glass-input"
                required
              >
                <option value="">Choose category</option>
                {expenseCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.name}
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={form.tagId}
                onChange={(e) => setForm({ ...form, tagId: e.target.value })}
                className="w-full px-3 py-1.5 text-sm glass-input"
                required
              >
                <option value="">Choose #tag</option>
                {tags.map((t) => (
                  <option key={t.id} value={t.id}>
                    #{t.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div>
            <label className="block text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1">
              Monthly Cap (₹)
            </label>
            <input
              type="number"
              min="1"
              step="1"
              placeholder="5000"
              value={form.monthlyCap}
              onChange={(e) => setForm({ ...form, monthlyCap: e.target.value })}
              className="w-full px-3 py-1.5 text-sm glass-input tabular-nums"
              required
            />
          </div>
          <div>
            <button
              type="submit"
              disabled={saving}
              className="w-full px-4 py-2 text-xs font-semibold glass-btn-primary disabled:opacity-50"
            >
              {saving ? 'Adding...' : 'Save Cap'}
            </button>
          </div>
        </form>
      )}

      {!loaded ? (
        <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant py-4">
          Loading watchlists...
        </p>
      ) : watchlists.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant py-3">
          No active watchlists yet. Add a soft cap for delivery apps, coffee runs, or trip #tags.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {watchlists.map((wl) => {
            const tone = getWatchlistTone(wl.status);
            const pct = Math.min(100, Math.max(0, Number(wl.percentUsed || 0)));
            const targetBadge =
              wl.targetType === 'MERCHANT'
                ? `Merchant: ${wl.merchantName}`
                : wl.targetType === 'CATEGORY'
                  ? `Category: ${wl.category?.name || ''}`
                  : `Tag: #${wl.tag?.name || ''}`;
            return (
              <div key={wl.id} className="glass-subcard p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-gray-800 dark:text-white glass:text-white truncate">
                      {wl.name}
                    </p>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant truncate">
                      {targetBadge} · {wl.transactionCount} txn{wl.transactionCount === 1 ? '' : 's'}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${tone.badge}`}>
                    {tone.label}
                  </span>
                </div>

                <div className="h-2 rounded-full bg-gray-200/80 dark:bg-gray-700 glass:bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${tone.bar}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-700 dark:text-gray-200 glass:text-white tabular-nums font-medium">
                    {formatIndianCurrency(wl.spent)} / {formatIndianCurrency(wl.monthlyCap)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(wl.id)}
                    className="text-gray-400 hover:text-rose-500 glass:text-white/50 glass:hover:text-rose-300 text-xs"
                    aria-label={`Delete watchlist ${wl.name}`}
                  >
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default WatchlistWidget;
