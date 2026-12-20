import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  EyeIcon,
  EyeSlashIcon,
  LockClosedIcon,
} from '@heroicons/react/24/outline';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { formatIndianCurrency } from '../../utils/helpers';
import {
  ASSET_TYPE_META,
  formatCompactInr,
} from '../../utils/phase3';
import { extractPdfText, isPdfFile } from '../../utils/pdfTextExtractor';
import { useTheme } from '../../context/ThemeContext';
import { getChartTheme } from '../../utils/chartTheme';

const NetWorthPage = () => {
  const { isGlass, darkMode, glassPalette } = useTheme();
  const chartTheme = getChartTheme({ isGlass, darkMode, glassPalette });

  const [snapshot, setSnapshot] = useState(null);
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Add Asset modal
  const [showAddAsset, setShowAddAsset] = useState(false);
  const [savingAsset, setSavingAsset] = useState(false);
  const [newAsset, setNewAsset] = useState({
    name: '',
    assetType: 'MUTUAL_FUND',
    institution: '',
    folioNumber: '',
    investedAmount: '',
    currentValue: '',
    notes: '',
  });

  // Update Valuation modal
  const [valuingAsset, setValuingAsset] = useState(null);
  const [valForm, setValForm] = useState({ value: '', investedAmount: '', asOfDate: '' });
  const [savingVal, setSavingVal] = useState(false);

  // CAS PDF Import modal
  const casFileInputRef = useRef(null);
  const casPasswordInputRef = useRef(null);
  const [showCasModal, setShowCasModal] = useState(false);
  const [casText, setCasText] = useState('');
  const [casFile, setCasFile] = useState(null);
  const [casPassword, setCasPassword] = useState('');
  const [showCasPassword, setShowCasPassword] = useState(false);
  const [casPasswordHint, setCasPasswordHint] = useState('');
  const [casExtracted, setCasExtracted] = useState(null);
  const [casPreview, setCasPreview] = useState(null);
  const [casBusy, setCasBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [nwRes, assetRes] = await Promise.all([
          api.get('/net-worth?months=12'),
          api.get('/assets'),
        ]);
        if (cancelled) return;
        setSnapshot(nwRes.data);
        setAssets(assetRes.data || []);
      } catch {
        if (!cancelled) toast.error('Failed to load Net Worth');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadNonce]);

  const handleCreateAsset = async (e) => {
    e.preventDefault();
    if (!newAsset.name.trim() || newAsset.currentValue === '') {
      toast.error('Enter asset name and current value');
      return;
    }
    setSavingAsset(true);
    try {
      await api.post('/assets', {
        name: newAsset.name.trim(),
        assetType: newAsset.assetType,
        institution: newAsset.institution.trim() || null,
        folioNumber: newAsset.folioNumber.trim() || null,
        investedAmount: newAsset.investedAmount ? Number(newAsset.investedAmount) : undefined,
        currentValue: Number(newAsset.currentValue),
        notes: newAsset.notes.trim() || null,
      });
      toast.success('Asset added');
      setShowAddAsset(false);
      setNewAsset({
        name: '',
        assetType: 'MUTUAL_FUND',
        institution: '',
        folioNumber: '',
        investedAmount: '',
        currentValue: '',
        notes: '',
      });
      setReloadNonce((n) => n + 1);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not add asset');
    } finally {
      setSavingAsset(false);
    }
  };

  const openValuationModal = (asset) => {
    setValuingAsset(asset);
    setValForm({
      value: String(Number(asset.currentValue || 0)),
      investedAmount: String(Number(asset.investedAmount || 0)),
      asOfDate: new Date().toISOString().split('T')[0],
    });
  };

  const handleSaveValuation = async (e) => {
    e.preventDefault();
    setSavingVal(true);
    try {
      await api.post(`/assets/${valuingAsset.id}/valuations`, {
        value: Number(valForm.value),
        investedAmount: valForm.investedAmount !== '' ? Number(valForm.investedAmount) : undefined,
        asOfDate: valForm.asOfDate || undefined,
      });
      toast.success('Valuation snapshot recorded');
      setValuingAsset(null);
      setReloadNonce((n) => n + 1);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update valuation');
    } finally {
      setSavingVal(false);
    }
  };

  const handleDeleteAsset = async (asset) => {
    if (!window.confirm(`Delete "${asset.name}" from your portfolio?`)) return;
    try {
      await api.delete(`/assets/${asset.id}`);
      toast.success('Asset removed');
      setReloadNonce((n) => n + 1);
    } catch {
      toast.error('Failed to delete asset');
    }
  };

  const resetCasModal = () => {
    setShowCasModal(false);
    setCasText('');
    setCasFile(null);
    setCasPassword('');
    setShowCasPassword(false);
    setCasPasswordHint('');
    setCasExtracted(null);
    setCasPreview(null);
    if (casFileInputRef.current) casFileInputRef.current.value = '';
  };

  const clearCasFile = () => {
    setCasFile(null);
    setCasPassword('');
    setShowCasPassword(false);
    setCasPasswordHint('');
    setCasExtracted(null);
    setCasPreview(null);
    if (casFileInputRef.current) casFileInputRef.current.value = '';
  };

  const handleCasFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isPdfFile(file)) {
      toast.error('Please select a PDF file.');
      if (casFileInputRef.current) casFileInputRef.current.value = '';
      return;
    }
    setCasFile(file);
    setCasPasswordHint('');
    setCasExtracted(null);
    setCasPreview(null);
  };

  const handleRunCas = async (previewOnly) => {
    if (!casFile && !casText.trim()) {
      toast.error('Upload a CAS PDF or paste CAS statement text.');
      return;
    }
    setCasBusy(true);
    setCasPasswordHint('');
    try {
      let statementText = casText.trim();

      if (casFile) {
        const fileKey = `${casFile.name}|${casFile.size}|${casFile.lastModified}|${casPassword}`;
        if (casExtracted?.fileKey === fileKey) {
          statementText = casExtracted.text;
        } else {
          const { text, pageCount } = await extractPdfText(casFile, casPassword);
          if (!text || !text.trim()) {
            toast.error(
              'No selectable text was found in this PDF. If it is a scanned image PDF, please paste the statement summary text below.'
            );
            return;
          }
          setCasExtracted({ fileKey, text, pageCount });
          statementText = text;
        }
      }

      const res = await api.post('/assets/import/cas', {
        casText: statementText,
        preview: previewOnly,
      });
      if (previewOnly) {
        setCasPreview(res.data);
        if ((res.data?.holdings || []).length === 0) {
          toast.error(res.data?.warnings?.[0] || 'No holdings detected');
        }
      } else {
        toast.success(`Imported ${res.data.importedCount}, updated ${res.data.updatedCount} mutual fund holdings!`);
        resetCasModal();
        setReloadNonce((n) => n + 1);
      }
    } catch (error) {
      if (
        error?.code === 'PDF_PASSWORD_REQUIRED' ||
        error?.code === 'PDF_PASSWORD_INCORRECT'
      ) {
        setCasPasswordHint(error.message);
        toast.error(error.message);
        window.requestAnimationFrame(() => casPasswordInputRef.current?.focus());
      } else {
        toast.error(error.response?.data?.error || error.message || 'CAS import failed');
      }
    } finally {
      setCasBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-10 text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant">
        Loading Net Worth...
      </div>
    );
  }

  const nw = snapshot || {
    netWorth: 0,
    totalAssets: 0,
    totalInvested: 0,
    unrealizedGain: 0,
    unrealizedGainPercent: 0,
    totalLiabilities: 0,
    loanLiabilities: 0,
    cardLiabilities: 0,
    bankBalances: 0,
    allocation: [],
    history: [],
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="page-title text-gray-800 dark:text-white glass:text-white glass-text-shadow">
            Net Worth & Investments
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-0.5">
            Assets + Bank Balances minus Loans & Unpaid Card Statements.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCasModal(true)}
            className="px-4 py-2 text-sm font-medium glass-btn-ghost"
          >
            📄 Import CAMS / KFintech CAS
          </button>
          <button
            type="button"
            onClick={() => setShowAddAsset(true)}
            className="px-4 py-2 text-sm glass-btn-primary"
          >
            + Add Asset
          </button>
        </div>
      </div>

      {/* Hero KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-surface p-5">
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Net Worth</p>
          <p
            className={`text-2xl font-bold tabular-nums mt-1 ${
              nw.netWorth >= 0
                ? 'text-emerald-600 dark:text-emerald-300 glass:text-emerald-300'
                : 'text-rose-600 dark:text-rose-300 glass:text-rose-300'
            }`}
          >
            {formatIndianCurrency(nw.netWorth)}
          </p>
          <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-1">
            {nw.assetCount} assets · {nw.loanCount} active loans
          </p>
        </div>

        <div className="glass-surface p-5">
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Total Assets</p>
          <p className="text-2xl font-bold text-gray-800 dark:text-white glass:text-white tabular-nums mt-1">
            {formatIndianCurrency(nw.totalAssets)}
          </p>
          <p
            className={`text-[11px] tabular-nums mt-1 ${
              nw.unrealizedGain >= 0
                ? 'text-emerald-600 dark:text-emerald-300 glass:text-emerald-300'
                : 'text-rose-600 dark:text-rose-300 glass:text-rose-300'
            }`}
          >
            {nw.unrealizedGain >= 0 ? '+' : ''}
            {formatIndianCurrency(nw.unrealizedGain)} ({nw.unrealizedGainPercent >= 0 ? '+' : ''}
            {nw.unrealizedGainPercent}%) gain
          </p>
        </div>

        <div className="glass-surface p-5">
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Total Liabilities</p>
          <p className="text-2xl font-bold text-rose-600 dark:text-rose-300 glass:text-rose-300 tabular-nums mt-1">
            {formatIndianCurrency(nw.totalLiabilities)}
          </p>
          <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant tabular-nums mt-1">
            Loans {formatCompactInr(nw.loanLiabilities)} · Cards {formatCompactInr(nw.cardLiabilities)}
          </p>
        </div>

        <div className="glass-surface p-5">
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Bank & Cash Liquid</p>
          <p className="text-2xl font-bold text-sky-600 dark:text-sky-300 glass:text-sky-300 tabular-nums mt-1">
            {formatIndianCurrency(nw.bankBalances)}
          </p>
          <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant tabular-nums mt-1">
            Investments {formatCompactInr(nw.investmentAssets)}
          </p>
        </div>
      </div>

      {/* Chart + Allocation */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-surface p-5 space-y-3">
          <h2 className="text-base font-semibold text-gray-800 dark:text-white glass:text-white">
            Net Worth Trajectory
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={nw.history || []}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} />
                <XAxis dataKey="month" stroke={chartTheme.axisStroke} tick={{ fontSize: 11 }} />
                <YAxis
                  stroke={chartTheme.axisStroke}
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => formatCompactInr(v)}
                />
                <Tooltip
                  contentStyle={chartTheme.tooltipStyle}
                  formatter={(v) => formatIndianCurrency(Number(v || 0))}
                />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="assets"
                  name="Assets"
                  stroke="#38bdf8"
                  fill="#38bdf8"
                  fillOpacity={0.14}
                />
                <Area
                  type="monotone"
                  dataKey="liabilities"
                  name="Liabilities"
                  stroke="#fb7185"
                  fill="#fb7185"
                  fillOpacity={0.12}
                />
                <Area
                  type="monotone"
                  dataKey="netWorth"
                  name="Net Worth"
                  stroke="#10b981"
                  fill="#10b981"
                  fillOpacity={0.22}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-surface p-5 space-y-3">
          <h2 className="text-base font-semibold text-gray-800 dark:text-white glass:text-white">
            Asset Allocation
          </h2>
          {(nw.allocation || []).length === 0 ? (
            <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant py-6">
              Add assets or import your CAS PDF to see your portfolio mix.
            </p>
          ) : (
            <div className="space-y-3">
              {nw.allocation.map((item) => {
                const meta = ASSET_TYPE_META[item.assetType] || ASSET_TYPE_META.OTHER;
                return (
                  <div key={item.assetType} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-gray-700 dark:text-gray-200 glass:text-glass-on-surface">
                        {meta.icon} {item.label}
                      </span>
                      <span className="tabular-nums font-semibold text-gray-800 dark:text-white glass:text-white">
                        {formatCompactInr(item.value)} ({item.sharePercent}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-gray-200/80 dark:bg-gray-700 glass:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${Math.min(100, item.sharePercent)}%`, backgroundColor: meta.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Holdings & Assets table */}
      <div className="glass-surface-dense overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-200/70 dark:border-gray-700 glass:border-white/10 flex items-center justify-between">
          <h2 className="text-base font-semibold text-gray-800 dark:text-white glass:text-white">
            Portfolio Holdings ({assets.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="glass-table-head">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold">Asset</th>
                <th className="px-4 py-3 text-left text-xs font-semibold">Type</th>
                <th className="px-4 py-3 text-right text-xs font-semibold">Invested</th>
                <th className="px-4 py-3 text-right text-xs font-semibold">Current Value</th>
                <th className="px-4 py-3 text-right text-xs font-semibold">Gain / Loss</th>
                <th className="px-4 py-3 text-center text-xs font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="glass-table-body">
              {assets.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-4 py-8 text-center text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                    No assets added yet.
                  </td>
                </tr>
              ) : (
                assets.map((a) => {
                  const meta = ASSET_TYPE_META[a.assetType] || ASSET_TYPE_META.OTHER;
                  const inv = Number(a.investedAmount || 0);
                  const cur = Number(a.currentValue || 0);
                  const gain = cur - inv;
                  return (
                    <tr key={a.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition">
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-800 dark:text-white glass:text-white">
                          {a.name}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                          {[a.institution, a.isin, a.units ? `${Number(a.units).toFixed(3)} units` : null]
                            .filter(Boolean)
                            .join(' · ') || 'Manual'}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-full glass-subcard">
                          {meta.icon} {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant">
                        {formatIndianCurrency(inv)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-gray-800 dark:text-white glass:text-white">
                        {formatIndianCurrency(cur)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right text-xs font-semibold tabular-nums ${
                          gain >= 0
                            ? 'text-emerald-600 dark:text-emerald-300 glass:text-emerald-300'
                            : 'text-rose-600 dark:text-rose-300 glass:text-rose-300'
                        }`}
                      >
                        {gain >= 0 ? '+' : ''}
                        {formatIndianCurrency(gain)}
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-3 text-xs">
                          <button
                            type="button"
                            onClick={() => openValuationModal(a)}
                            className="text-blue-600 dark:text-blue-400 glass:text-glass-secondary hover:underline"
                          >
                            Update Value
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAsset(a)}
                            className="text-rose-600 dark:text-rose-400 glass:text-glass-error hover:underline"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Asset Modal */}
      {showAddAsset &&
        createPortal(
          <div className="fixed inset-0 glass-scrim fade-scrim flex items-center justify-center z-50 p-4">
            <div className="glass-surface-elevated spring-pop max-w-md w-full p-6">
              <h2 className="text-xl font-bold text-gray-800 dark:text-white glass:text-white mb-4">
                Add Asset / Investment
              </h2>
              <form onSubmit={handleCreateAsset} className="space-y-3">
                <div>
                  <label className="block text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1">
                    Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Parag Parikh Flexi Cap, EPF, HDFC FD"
                    value={newAsset.name}
                    onChange={(e) => setNewAsset({ ...newAsset, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm glass-input"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1">
                      Asset Type
                    </label>
                    <select
                      value={newAsset.assetType}
                      onChange={(e) => setNewAsset({ ...newAsset, assetType: e.target.value })}
                      className="w-full px-3 py-2 text-sm glass-input"
                    >
                      {Object.entries(ASSET_TYPE_META).map(([key, meta]) => (
                        <option key={key} value={key}>
                          {meta.icon} {meta.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1">
                      Institution (optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Zerodha, EPFO, SBI"
                      value={newAsset.institution}
                      onChange={(e) => setNewAsset({ ...newAsset, institution: e.target.value })}
                      className="w-full px-3 py-2 text-sm glass-input"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1">
                      Invested Amount (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Optional"
                      value={newAsset.investedAmount}
                      onChange={(e) => setNewAsset({ ...newAsset, investedAmount: e.target.value })}
                      className="w-full px-3 py-2 text-sm glass-input tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1">
                      Current Value (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={newAsset.currentValue}
                      onChange={(e) => setNewAsset({ ...newAsset, currentValue: e.target.value })}
                      className="w-full px-3 py-2 text-sm glass-input tabular-nums"
                      required
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddAsset(false)}
                    className="px-4 py-2 text-sm glass-btn-ghost"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingAsset}
                    className="px-4 py-2 text-sm glass-btn-primary disabled:opacity-50"
                  >
                    {savingAsset ? 'Saving...' : 'Save Asset'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Update Valuation Modal */}
      {valuingAsset &&
        createPortal(
          <div className="fixed inset-0 glass-scrim fade-scrim flex items-center justify-center z-50 p-4">
            <div className="glass-surface-elevated spring-pop max-w-md w-full p-6">
              <h2 className="text-xl font-bold text-gray-800 dark:text-white glass:text-white mb-1">
                Update Valuation
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mb-4">
                {valuingAsset.name}
              </p>
              <form onSubmit={handleSaveValuation} className="space-y-3">
                <div>
                  <label className="block text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1">
                    Latest Value (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={valForm.value}
                    onChange={(e) => setValForm({ ...valForm, value: e.target.value })}
                    className="w-full px-3 py-2 text-sm glass-input tabular-nums"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1">
                    Invested Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={valForm.investedAmount}
                    onChange={(e) => setValForm({ ...valForm, investedAmount: e.target.value })}
                    className="w-full px-3 py-2 text-sm glass-input tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1">
                    As Of Date
                  </label>
                  <input
                    type="date"
                    value={valForm.asOfDate}
                    onChange={(e) => setValForm({ ...valForm, asOfDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm glass-input"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setValuingAsset(null)}
                    className="px-4 py-2 text-sm glass-btn-ghost"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingVal}
                    className="px-4 py-2 text-sm glass-btn-primary disabled:opacity-50"
                  >
                    {savingVal ? 'Updating...' : 'Save Snapshot'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* CAMS / KFintech CAS PDF Import Modal */}
      {showCasModal &&
        createPortal(
          <div className="fixed inset-0 glass-scrim fade-scrim flex items-center justify-center z-50 p-4 overflow-y-auto">
            <div className="glass-surface-elevated spring-pop max-w-2xl w-full p-6 my-8 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-gray-800 dark:text-white glass:text-white">
                    Import CAMS / KFintech CAS Statement
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-0.5">
                    Upload a CAMS / KFintech / MFCentral CAS PDF (including password-protected PDFs) or paste the mutual fund valuation text below.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetCasModal}
                  className="text-gray-400 hover:text-gray-700 glass:text-white/60 glass:hover:text-white"
                >
                  ✕
                </button>
              </div>

              <div className="glass-subcard p-3 space-y-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="cas-pdf-file"
                    className="block text-xs font-medium text-gray-700 dark:text-gray-200 glass:text-glass-on-surface"
                  >
                    Upload CAS PDF
                  </label>
                  <input
                    ref={casFileInputRef}
                    id="cas-pdf-file"
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={handleCasFileChange}
                    className="block w-full text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant"
                  />
                  {casFile && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <p className="text-[11px] text-emerald-600 dark:text-emerald-300 glass:text-emerald-300 truncate">
                        Selected: {casFile.name}
                        {casExtracted?.pageCount ? ` · ${casExtracted.pageCount} page${casExtracted.pageCount === 1 ? '' : 's'} unlocked` : ''}
                      </p>
                      <button
                        type="button"
                        onClick={clearCasFile}
                        className="text-[11px] font-medium text-red-600 dark:text-red-400 glass:text-glass-error hover:underline"
                      >
                        Remove file
                      </button>
                    </div>
                  )}
                </div>

                {casFile && (
                  <div className="space-y-1.5 pt-2 border-t border-gray-200/60 dark:border-gray-700/70 glass:border-white/10">
                    <label
                      htmlFor="cas-pdf-password"
                      className="block text-xs font-medium text-gray-700 dark:text-gray-200 glass:text-glass-on-surface"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <LockClosedIcon className="h-3.5 w-3.5" />
                        PDF password (if password-protected)
                      </span>
                    </label>
                    <div className="relative max-w-md">
                      <input
                        ref={casPasswordInputRef}
                        id="cas-pdf-password"
                        type={showCasPassword ? 'text' : 'password'}
                        value={casPassword}
                        onChange={(e) => {
                          setCasPassword(e.target.value);
                          setCasExtracted(null);
                          setCasPreview(null);
                          if (casPasswordHint) setCasPasswordHint('');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !casBusy) {
                            e.preventDefault();
                            handleRunCas(true);
                          }
                        }}
                        placeholder="Enter CAS PDF password (e.g. PAN or custom password)"
                        autoComplete="off"
                        className="w-full px-3 py-2 pr-10 text-sm glass-input"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCasPassword((prev) => !prev)}
                        aria-label={showCasPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-white glass:text-white/70 glass:hover:text-white"
                      >
                        {showCasPassword ? <EyeSlashIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                      </button>
                    </div>
                    {casPasswordHint ? (
                      <p className="text-xs text-amber-700 dark:text-amber-300 glass:text-amber-200 font-medium">
                        {casPasswordHint}
                      </p>
                    ) : (
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                        Decrypted locally in your browser — your PDF and password never leave your device.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-200 glass:text-glass-on-surface">
                    Or paste CAS summary text
                  </label>
                  {casExtracted?.text && casPreview && (casPreview.holdings || []).length === 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setCasText(casExtracted.text);
                        setCasFile(null);
                        setCasExtracted(null);
                        setCasPreview(null);
                        if (casFileInputRef.current) casFileInputRef.current.value = '';
                      }}
                      className="text-[11px] font-medium text-blue-600 dark:text-blue-400 glass:text-glass-secondary hover:underline"
                    >
                      Inspect extracted PDF text
                    </button>
                  )}
                </div>
                <textarea
                  rows={5}
                  placeholder="Folio No: 10293847&#10;HDFC Flexi Cap Fund - Direct Plan - Growth (ISIN: INF179K01UT0)&#10;Closing Unit Balance: 412.560  NAV on 08-Dec-2026: INR 218.45  Cost Value: 65,000.00  Market Value: INR 90,123.73"
                  value={casText}
                  onChange={(e) => {
                    setCasText(e.target.value);
                    setCasPreview(null);
                  }}
                  className="w-full px-3 py-2 text-xs glass-input font-mono"
                />
              </div>

              {casPreview && Array.isArray(casPreview.holdings) && casPreview.holdings.length > 0 && (
                <div className="glass-subcard p-3 space-y-2 max-h-52 overflow-y-auto">
                  <p className="text-xs font-semibold text-gray-800 dark:text-white glass:text-white">
                    Preview ({casPreview.holdings.length} schemes · Total{' '}
                    {formatIndianCurrency(casPreview.summary?.totalCurrentValue || 0)})
                  </p>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                        <th className="py-1">Scheme</th>
                        <th className="py-1 text-right">Units</th>
                        <th className="py-1 text-right">Invested</th>
                        <th className="py-1 text-right">Market Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {casPreview.holdings.map((h, idx) => (
                        <tr key={idx} className="border-t border-gray-200/50 dark:border-gray-700 glass:border-white/10">
                          <td className="py-1 pr-2">
                            <p className="font-medium text-gray-800 dark:text-white glass:text-white">{h.name}</p>
                            <p className="text-[10px] text-gray-500 glass:text-glass-on-surface-variant">
                              {[h.folioNumber && `Folio ${h.folioNumber}`, h.isin].filter(Boolean).join(' · ')}
                            </p>
                          </td>
                          <td className="py-1 text-right tabular-nums">{h.units ?? '—'}</td>
                          <td className="py-1 text-right tabular-nums">{formatIndianCurrency(h.investedAmount)}</td>
                          <td className="py-1 text-right font-semibold tabular-nums">
                            {formatIndianCurrency(h.currentValue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={resetCasModal}
                  className="px-4 py-2 text-sm glass-btn-ghost"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={casBusy}
                  onClick={() => handleRunCas(true)}
                  className="px-4 py-2 text-sm glass-btn-ghost disabled:opacity-40"
                >
                  {casBusy ? 'Parsing...' : 'Preview Holdings'}
                </button>
                <button
                  type="button"
                  disabled={casBusy}
                  onClick={() => handleRunCas(false)}
                  className="px-4 py-2 text-sm font-semibold glass-btn-primary disabled:opacity-40"
                >
                  Import & Update Net Worth
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default NetWorthPage;
