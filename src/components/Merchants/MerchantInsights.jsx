import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { formatIndianCurrency } from '../../utils/helpers';
import { useConfirm } from '../../context/ConfirmContext';
import { SkeletonBlock } from '../Common/Skeleton';
import MerchantTransactionsDrawer from './MerchantTransactionsDrawer';

const TrendBadge = ({ trend }) => {
  if (trend === 'up') {
    return (
      <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 glass:bg-rose-500/20 glass:text-rose-200 glass:border glass:border-rose-400/30">
        ▲ Up
      </span>
    );
  }
  if (trend === 'down') {
    return (
      <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 glass:bg-emerald-400/20 glass:text-emerald-200 glass:border glass:border-emerald-300/30">
        ▼ Down
      </span>
    );
  }
  if (trend === 'new') {
    return (
      <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300 glass:bg-sky-400/20 glass:text-sky-200 glass:border glass:border-sky-300/30">
        New
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300 glass:bg-white/10 glass:text-slate-300 glass:border glass:border-white/15">
      — Flat
    </span>
  );
};

// ⭐ Manage panel with alias support
const ManageMerchantsPanel = () => {
  const confirm = useConfirm();
  const [merchants, setMerchants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [importing, setImporting] = useState(false);
  // ⭐ alias state per merchant
  const [aliasInputId, setAliasInputId] = useState(null);
  const [aliasInput, setAliasInput] = useState('');
  const newNameInputRef = useRef(null);
  const aliasInputRef = useRef(null);

  const fetchMerchants = async () => {
    try {
      const res = await api.get('/merchant-list');
      setMerchants(res.data || []);
    } catch {
      toast.error('Failed to load merchants');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get('/merchant-list');
        if (!cancelled) setMerchants(res.data || []);
      } catch {
        if (!cancelled) toast.error('Failed to load merchants');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      toast('Enter a merchant name to add');
      newNameInputRef.current?.focus();
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/merchant-list', { name: trimmed });
      setMerchants((prev) => [res.data, ...prev]);
      setNewName('');
      toast.success(`Merchant "${trimmed}" added`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to add merchant');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (m) => {
    try {
      const res = await api.put(`/merchant-list/${m.id}`, { isActive: !m.isActive });
      setMerchants((prev) => prev.map((x) => (x.id === m.id ? res.data : x)));
    } catch {
      toast.error('Failed to update');
    }
  };

  const handleSaveEdit = async (id) => {
    if (!editName.trim()) return;
    try {
      const res = await api.put(`/merchant-list/${id}`, { name: editName.trim() });
      setMerchants((prev) => prev.map((x) => (x.id === id ? res.data : x)));
      setEditingId(null);
      toast.success('Renamed');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed');
    }
  };

  const handleDelete = async (m) => {
    const ok = await confirm({
      title: `Remove "${m.name}"?`,
      message: 'Existing expenses will keep the merchant name; only the saved list entry is removed.',
      confirmLabel: 'Remove',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/merchant-list/${m.id}`);
      setMerchants((prev) => prev.filter((x) => x.id !== m.id));
      toast.success('Removed');
    } catch {
      toast.error('Delete failed');
    }
  };

  const handleImportExisting = async () => {
    const ok = await confirm({
      title: 'Import existing merchants?',
      message: 'This adds all merchant names already used in your expense history into your managed merchant list.',
      confirmLabel: 'Import Merchants',
      variant: 'primary',
    });
    if (!ok) return;
    setImporting(true);
    try {
      const res = await api.post('/merchant-list/import-existing');
      toast.success(`Imported ${res.data.added} new merchant${res.data.added === 1 ? '' : 's'}`);
      await fetchMerchants();
    } catch {
      toast.error('Import failed');
    } finally {
      setImporting(false);
    }
  };

  // ⭐ Add an alias
  const handleAddAlias = async (merchantId) => {
    const alias = aliasInput.trim();
    if (!alias) {
      toast('Enter an alias name first');
      aliasInputRef.current?.focus();
      return;
    }
    try {
      const res = await api.post(`/merchant-list/${merchantId}/aliases`, { alias });
      setMerchants((prev) => prev.map((x) => (x.id === merchantId ? res.data : x)));
      setAliasInput('');
      setAliasInputId(null);
      toast.success(`Alias "${alias}" added`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to add alias');
    }
  };

  // ⭐ Remove an alias
  const handleRemoveAlias = async (merchantId, alias) => {
    const ok = await confirm({
      title: `Remove alias "${alias}"?`,
      message: 'Future imports matching this alias will no longer map automatically to this merchant.',
      confirmLabel: 'Remove Alias',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      const res = await api.delete(
        `/merchant-list/${merchantId}/aliases/${encodeURIComponent(alias)}`
      );
      setMerchants((prev) => prev.map((x) => (x.id === merchantId ? res.data : x)));
      toast.success('Alias removed');
    } catch {
      toast.error('Failed to remove alias');
    }
  };

  return (
    <div className="glass-surface p-4 glass:p-5 mb-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white">
            Manage Regular Merchants
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-0.5">
            These appear as a dropdown when you add or edit an expense. Aliases group variants under one name.
          </p>
        </div>
        <button
          onClick={handleImportExisting}
          disabled={importing}
          className="text-xs px-3 py-1.5 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded hover:bg-gray-200 dark:hover:bg-gray-600 glass-btn-ghost disabled:opacity-50"
        >
          {importing ? 'Importing…' : '⬇ Import from existing expenses'}
        </button>
      </div>

      {/* Add new */}
      <form onSubmit={handleCreate} className="flex flex-wrap gap-2 mb-4">
        <input
          ref={newNameInputRef}
          type="text"
          placeholder="Add a new merchant…"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          className="flex-1 min-w-[200px] px-3 py-2 glass-input text-sm"
        />
        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 glass-btn-primary text-sm disabled:opacity-50"
        >
          {submitting ? 'Adding…' : '+ Add'}
        </button>
      </form>

      {/* List */}
      {loading ? (
        <div className="space-y-2.5 py-2" role="status" aria-label="Loading managed merchants">
          <SkeletonBlock className="h-12 w-full" />
          <SkeletonBlock className="h-12 w-full" />
          <SkeletonBlock className="h-12 w-full" />
        </div>
      ) : merchants.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant text-center py-4">
          No merchants yet. Add one above or import from existing expenses.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {merchants.map((m) => (
            <div
              key={m.id}
              className={`border rounded-lg glass:rounded-xl p-3 ${
                m.isActive
                  ? 'border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 glass:bg-white/[0.07] glass:border-white/15'
                  : 'border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 glass:bg-white/[0.03] glass:border-white/10 opacity-70'
              }`}
            >
              {/* Top row: name + actions */}
              <div className="flex flex-wrap items-center gap-2">
                {editingId === m.id ? (
                  <>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveEdit(m.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      className="bg-transparent border-b border-blue-500 glass:border-white outline-none text-sm w-40 text-gray-800 dark:text-white glass:text-white"
                      autoFocus
                    />
                    <button onClick={() => handleSaveEdit(m.id)} className="text-green-600 glass:text-emerald-300 hover:text-green-700 text-xs font-medium">Save</button>
                    <button onClick={() => setEditingId(null)} className="text-gray-400 hover:text-gray-600 glass:hover:text-white text-xs">✕</button>
                  </>
                ) : (
                  <>
                    <span className={`text-sm font-medium ${m.isActive ? 'text-gray-800 dark:text-white glass:text-white' : 'text-gray-400 dark:text-gray-500 glass:text-white/45 line-through'}`}>
                      🏪 {m.name}
                    </span>
                    <button onClick={() => { setEditingId(m.id); setEditName(m.name); }} className="text-blue-500 glass:text-glass-secondary hover:text-blue-700 text-xs" title="Rename">✎</button>
                    <button onClick={() => handleToggleActive(m)} className="text-amber-500 glass:text-amber-300 hover:text-amber-700 text-xs" title={m.isActive ? 'Deactivate' : 'Activate'}>
                      {m.isActive ? '◐' : '○'}
                    </button>
                    <button onClick={() => handleDelete(m)} className="text-red-500 glass:text-glass-error hover:text-red-700 text-xs" title="Remove">✕</button>
                    <button
                      onClick={() => {
                        setAliasInputId(aliasInputId === m.id ? null : m.id);
                        setAliasInput('');
                      }}
                      className="ml-2 text-xs px-2 py-0.5 rounded bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-200 hover:bg-purple-200 dark:hover:bg-purple-800 glass:bg-white/10 glass:text-glass-on-surface glass:border glass:border-white/20 glass:hover:bg-white/20 glass:rounded-full transition"
                    >
                      + alias
                    </button>
                  </>
                )}
              </div>

              {/* Aliases chips */}
              {m.aliases && m.aliases.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2 ml-1">
                  {m.aliases.map((a) => (
                    <span
                      key={a}
                      className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-600 text-gray-700 dark:text-gray-200 glass:bg-white/10 glass:text-glass-on-surface glass:border glass:border-white/15"
                    >
                      {a}
                      <button
                        onClick={() => handleRemoveAlias(m.id, a)}
                        className="text-gray-400 hover:text-red-500 glass:hover:text-rose-300 text-xs"
                        title="Remove alias"
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* Alias input */}
              {aliasInputId === m.id && (
                <div className="flex gap-2 mt-2">
                  <input
                    ref={aliasInputRef}
                    type="text"
                    value={aliasInput}
                    onChange={(e) => setAliasInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') { e.preventDefault(); handleAddAlias(m.id); }
                      if (e.key === 'Escape') setAliasInputId(null);
                    }}
                    placeholder="e.g., AMZN, amazon.in"
                    className="flex-1 px-2.5 py-1 text-sm glass-input"
                    autoFocus
                  />
                  <button type="button" onClick={() => handleAddAlias(m.id)} className="px-3 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded text-xs glass-btn-primary">Add</button>
                  <button type="button" onClick={() => setAliasInputId(null)} className="px-3 py-1 glass-btn-ghost text-xs">Cancel</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const MerchantInsights = () => {
  const [merchants, setMerchants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [monthFilter, setMonthFilter] = useState(
    `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`
  );
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('monthSpent');
  const [selectedMerchant, setSelectedMerchant] = useState(null); // ⭐

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get('/merchants/stats', { params: { month: monthFilter } });
        if (!cancelled) setMerchants(res.data?.merchants || []);
      } catch {
        if (!cancelled) toast.error('Failed to load merchant insights');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [monthFilter]);

  const filtered = merchants
    .filter((m) => m.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      if (sortBy === 'monthSpent') return b.monthSpent - a.monthSpent;
      if (sortBy === 'allTimeSpent') return b.allTimeSpent - a.allTimeSpent;
      if (sortBy === 'count') return b.monthCount - a.monthCount;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return 0;
    });

  const totalMonth = filtered.reduce((s, m) => s + m.monthSpent, 0);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="page-title text-gray-800 dark:text-white glass:text-white glass-text-shadow">
            Merchant Insights
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-1">
            See where your money actually goes — by shop, brand, or website. Click any row for detail.
          </p>
        </div>
        <input
          type="month"
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          className="px-3 py-2 text-sm glass-input"
        />
      </div>

      <ManageMerchantsPanel />

      <div className="snap-rail md:grid-cols-3 md:gap-4 mb-6">
        <div className="glass-surface p-4 glass:p-5">
          <p className="text-sm text-gray-500 dark:text-gray-400 glass:font-medium glass:text-glass-on-surface-variant">
            Merchants active
          </p>
          <p className="kpi-hero text-gray-800 dark:text-white glass:text-white mt-0.5">
            {filtered.length}
          </p>
        </div>
        <div className="glass-surface p-4 glass:p-5">
          <p className="text-sm text-gray-500 dark:text-gray-400 glass:font-medium glass:text-glass-on-surface-variant">
            Total spent
          </p>
          <p className="kpi-hero text-gray-800 dark:text-white glass:text-white mt-0.5">
            {formatIndianCurrency(totalMonth)}
          </p>
        </div>
        <div className="glass-surface p-4 glass:p-5">
          <p className="text-sm text-gray-500 dark:text-gray-400 glass:font-medium glass:text-glass-on-surface-variant">
            Average per merchant
          </p>
          <p className="kpi-hero text-gray-800 dark:text-white glass:text-white mt-0.5">
            {formatIndianCurrency(filtered.length > 0 ? totalMonth / filtered.length : 0)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-4 mb-4 glass-surface p-4">
        <input
          type="text"
          placeholder="Search merchant..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="px-3 py-2 text-sm glass-input flex-1 min-w-[200px]"
        />
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="px-3 py-2 text-sm glass-input"
        >
          <option value="monthSpent">Sort by This Month</option>
          <option value="allTimeSpent">Sort by All Time</option>
          <option value="count">Sort by Frequency</option>
          <option value="name">Sort by Name</option>
        </select>
      </div>

      {loading ? (
        <div className="glass-surface-dense p-4 space-y-3" role="status" aria-label="Loading merchant insights">
          <SkeletonBlock className="h-10 w-full" />
          <SkeletonBlock className="h-10 w-full" />
          <SkeletonBlock className="h-10 w-full" />
          <SkeletonBlock className="h-10 w-full" />
          <SkeletonBlock className="h-10 w-full" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-surface p-10 text-center">
          <p className="text-slate-500 dark:text-slate-400 glass:text-glass-on-surface mb-2">No merchant data for this month.</p>
          <p className="text-sm text-slate-400 dark:text-slate-500 glass:text-glass-on-surface-variant">Add a merchant name to your expenses to see insights here.</p>
        </div>
      ) : (
        <div className="glass-surface-dense cv-auto overflow-hidden">
          <div className="overflow-auto max-h-[65vh]">
            <table className="w-full">
              <thead className="glass-table-head sticky-table-head">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">#</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Merchant</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Primary Category</th>
                  <th className="px-4 py-3 text-right text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">This Month</th>
                  <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Visits</th>
                  <th className="px-4 py-3 text-right text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Avg</th>
                  <th className="px-4 py-3 text-right text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">All Time</th>
                  <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Trend</th>
                  <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Actions</th>
                </tr>
              </thead>
              <tbody className="glass-table-body">
                {filtered.map((m, idx) => (
                  <tr
                    key={m.name}
                    onClick={() => setSelectedMerchant(m.name)}
                    className="hover:bg-gray-50 dark:hover:bg-gray-700 transition cursor-pointer"
                    title="Click for recent transactions"
                  >
                    <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant tabular-nums">{idx + 1}</td>
                    <td className="px-4 py-3 text-sm font-medium text-gray-800 dark:text-white glass:text-white">
                      <span className="inline-flex items-center gap-1">
                        <span className="text-gray-400">🏪</span>
                        {m.name}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300 glass:text-glass-on-surface">
                      {m.primaryCategory ? <>{m.primaryCategory.icon} {m.primaryCategory.name}</> : <span className="text-gray-400 glass:text-white/40">—</span>}
                    </td>
                    <td className="px-4 py-3 text-sm font-semibold text-right text-gray-800 dark:text-white glass:text-white tabular-nums">
                      {formatIndianCurrency(m.monthSpent)}
                    </td>
                    <td className="px-4 py-3 text-sm text-center text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant tabular-nums">
                      {m.monthCount}
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant tabular-nums">
                      {formatIndianCurrency(m.monthAvg)}
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant tabular-nums">
                      {formatIndianCurrency(m.allTimeSpent)}
                    </td>
                    <td className="px-4 py-3 text-center"><TrendBadge trend={m.trend} /></td>
                    <td className="px-4 py-3 text-center">
                      <Link
                        to={`/expenses?merchant=${encodeURIComponent(m.name)}`}
                        onClick={(e) => e.stopPropagation()}
                        className="text-blue-600 dark:text-blue-400 glass:text-glass-secondary hover:underline text-sm"
                      >
                        Filter
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ⭐ Drawer */}
      <MerchantTransactionsDrawer
        merchantName={selectedMerchant}
        onClose={() => setSelectedMerchant(null)}
      />
    </div>
  );
};

export default MerchantInsights;