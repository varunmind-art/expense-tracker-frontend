import { useState, useEffect } from 'react';
import { BanknotesIcon, TrashIcon } from '@heroicons/react/24/outline';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { formatIndianCurrency } from '../../utils/helpers';
import { formatTargetMonth, getGoalPacingBadge } from '../../utils/phase2';
import { useConfirm } from '../../context/ConfirmContext';
import KebabMenu from '../Common/KebabMenu';
import ResponsiveSheet from '../Common/ResponsiveSheet';
import { CardGridSkeleton } from '../Common/Skeleton';

const ICON_PRESETS = ['🎯', '🛟', '🚗', '✈️', '🏠', '💻', '🎓', '💍'];
const COLOR_PRESETS = ['#10b981', '#38bdf8', '#8b5cf6', '#f59e0b', '#ec4899', '#ef4444'];

const GoalProgressRing = ({ percent = 0, color = '#10b981', icon = '🎯' }) => {
  const clamped = Math.min(100, Math.max(0, Number(percent || 0)));
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
      <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke="currentColor"
          className="text-gray-200 dark:text-gray-700 glass:text-white/10"
          strokeWidth="6"
        />
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke={color || '#10b981'}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 500ms ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg leading-none">{icon || '🎯'}</span>
        <span className="text-[11px] font-semibold tabular-nums text-gray-800 dark:text-white glass:text-white mt-0.5">
          {Math.round(clamped)}%
        </span>
      </div>
    </div>
  );
};

const GoalsPage = () => {
  const confirm = useConfirm();
  const [goals, setGoals] = useState([]);
  const [totals, setTotals] = useState({
    totalTarget: 0,
    totalSaved: 0,
    totalRemaining: 0,
    totalMonthlyRequired: 0,
    activeCount: 0,
    completedCount: 0,
  });
  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [showCreate, setShowCreate] = useState(false);
  const [savingGoal, setSavingGoal] = useState(false);
  const [newGoal, setNewGoal] = useState({
    name: '',
    icon: '🎯',
    color: '#10b981',
    targetAmount: '',
    savedOffset: '',
    targetDate: '',
    categoryId: '',
    note: '',
  });

  const [contributingGoal, setContributingGoal] = useState(null);
  const [contribution, setContribution] = useState({
    amount: '',
    date: new Date().toISOString().split('T')[0],
    accountId: '',
    note: '',
  });
  const [submittingContrib, setSubmittingContrib] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [goalsRes, catRes, accRes] = await Promise.all([
          api.get('/goals'),
          api.get('/categories'),
          api.get('/accounts').catch(() => ({ data: [] })),
        ]);
        if (cancelled) return;
        setGoals(goalsRes.data?.goals || []);
        setTotals(goalsRes.data?.totals || {
          totalTarget: 0,
          totalSaved: 0,
          totalRemaining: 0,
          totalMonthlyRequired: 0,
          activeCount: 0,
          completedCount: 0,
        });
        setCategories(catRes.data || []);
        setAccounts(accRes.data || []);
      } catch {
        if (!cancelled) toast.error('Failed to load goals');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [reloadNonce]);

  const savingsCategories = categories.filter((c) => c.type === 'SAVINGS');

  const handleCreateGoal = async (e) => {
    e.preventDefault();
    if (!newGoal.name.trim() || !newGoal.targetAmount || Number(newGoal.targetAmount) <= 0) {
      toast.error('Enter a goal name and positive target amount.');
      return;
    }
    setSavingGoal(true);
    try {
      await api.post('/goals', {
        name: newGoal.name.trim(),
        icon: newGoal.icon,
        color: newGoal.color,
        targetAmount: Number(newGoal.targetAmount),
        savedOffset: newGoal.savedOffset ? Number(newGoal.savedOffset) : 0,
        targetDate: newGoal.targetDate || null,
        categoryId: newGoal.categoryId || null,
        note: newGoal.note.trim() || null,
      });
      toast.success('Sinking fund goal created!');
      setNewGoal({
        name: '',
        icon: '🎯',
        color: '#10b981',
        targetAmount: '',
        savedOffset: '',
        targetDate: '',
        categoryId: '',
        note: '',
      });
      setShowCreate(false);
      setReloadNonce((n) => n + 1);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not create goal');
    } finally {
      setSavingGoal(false);
    }
  };

  const handleDeleteGoal = async (goal) => {
    const ok = await confirm({
      title: `Delete "${goal.name}"?`,
      message: 'Linked savings entries will remain intact in your ledger.',
      confirmLabel: 'Delete Goal',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/goals/${goal.id}`);
      toast.success('Goal deleted');
      setReloadNonce((n) => n + 1);
    } catch {
      toast.error('Failed to delete goal');
    }
  };

  const openContribute = (goal) => {
    setContributingGoal(goal);
    setContribution({
      amount: goal.requiredMonthlyContribution ? String(goal.requiredMonthlyContribution) : '',
      date: new Date().toISOString().split('T')[0],
      accountId: '',
      note: `Contribution to ${goal.name}`,
    });
  };

  const handleSubmitContribution = async (e) => {
    e.preventDefault();
    if (!contribution.amount || Number(contribution.amount) <= 0) {
      toast.error('Enter a positive contribution amount');
      return;
    }
    setSubmittingContrib(true);
    try {
      await api.post(`/goals/${contributingGoal.id}/contribute`, {
        amount: Number(contribution.amount),
        date: contribution.date,
        accountId: contribution.accountId || null,
        note: contribution.note.trim() || null,
      });
      toast.success('Savings contribution logged!');
      setContributingGoal(null);
      setReloadNonce((n) => n + 1);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to log contribution');
    } finally {
      setSubmittingContrib(false);
    }
  };

  if (loading) {
    return <CardGridSkeleton cards={4} titleWidth="w-52" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="page-title text-gray-800 dark:text-white glass:text-white glass-text-shadow">
            Goals & Sinking Funds
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-0.5">
            Track annual expenses, emergency funds, and prepayments linked to Savings entries.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="px-4 py-2 text-sm glass-btn-primary touch-target"
        >
          {showCreate ? 'Close' : '+ New Sinking Fund'}
        </button>
      </div>

      {/* Summary KPI strip */}
      <div className="snap-rail md:grid-cols-2 lg:grid-cols-4 md:gap-4">
        <div className="glass-surface p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Total Saved</p>
          <p className="text-xl font-bold text-emerald-600 dark:text-emerald-300 glass:text-emerald-300 tabular-nums mt-1">
            {formatIndianCurrency(totals.totalSaved)}
          </p>
        </div>
        <div className="glass-surface p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Total Targets</p>
          <p className="text-xl font-bold text-gray-800 dark:text-white glass:text-white tabular-nums mt-1">
            {formatIndianCurrency(totals.totalTarget)}
          </p>
        </div>
        <div className="glass-surface p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Remaining</p>
          <p className="text-xl font-bold text-gray-800 dark:text-white glass:text-white tabular-nums mt-1">
            {formatIndianCurrency(totals.totalRemaining)}
          </p>
        </div>
        <div className="glass-surface p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Monthly Pacing Need</p>
          <p className="text-xl font-bold text-sky-600 dark:text-sky-300 glass:text-sky-300 tabular-nums mt-1">
            {formatIndianCurrency(totals.totalMonthlyRequired)}/mo
          </p>
        </div>
      </div>

      {/* Create Goal Form */}
      {showCreate && (
        <form onSubmit={handleCreateGoal} className="glass-surface p-6 space-y-4">
          <h2 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white">
            Create Sinking Fund / Goal
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1">
                Goal Name
              </label>
              <input
                type="text"
                placeholder="e.g. Annual Car Insurance, Home Loan Prepayment"
                value={newGoal.name}
                onChange={(e) => setNewGoal({ ...newGoal, name: e.target.value })}
                className="w-full px-3 py-2 text-sm glass-input"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1">
                Target Amount (₹)
              </label>
              <input
                type="number"
                min="1"
                step="1"
                placeholder="50000"
                value={newGoal.targetAmount}
                onChange={(e) => setNewGoal({ ...newGoal, targetAmount: e.target.value })}
                className="w-full px-3 py-2 text-sm glass-input tabular-nums"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1">
                Target Date (optional)
              </label>
              <input
                type="date"
                value={newGoal.targetDate}
                onChange={(e) => setNewGoal({ ...newGoal, targetDate: e.target.value })}
                className="w-full px-3 py-2 text-sm glass-input"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1">
                Already Saved Offset (₹)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                placeholder="0"
                value={newGoal.savedOffset}
                onChange={(e) => setNewGoal({ ...newGoal, savedOffset: e.target.value })}
                className="w-full px-3 py-2 text-sm glass-input tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1">
                Default Savings Category
              </label>
              <select
                value={newGoal.categoryId}
                onChange={(e) => setNewGoal({ ...newGoal, categoryId: e.target.value })}
                className="w-full px-3 py-2 text-sm glass-input"
              >
                <option value="">Auto-pick Savings category</option>
                {savingsCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-center gap-4">
              <div>
                <span className="block text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1">
                  Icon
                </span>
                <div className="flex gap-1">
                  {ICON_PRESETS.map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      onClick={() => setNewGoal({ ...newGoal, icon: ic })}
                      className={`w-8 h-8 rounded-lg text-base flex items-center justify-center ${
                        newGoal.icon === ic
                          ? 'bg-emerald-500/20 ring-2 ring-emerald-400'
                          : 'bg-gray-100 dark:bg-gray-700 glass:bg-white/10'
                      }`}
                    >
                      {ic}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="block text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1">
                  Ring Color
                </span>
                <div className="flex gap-1.5 items-center h-8">
                  {COLOR_PRESETS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setNewGoal({ ...newGoal, color: col })}
                      className={`w-6 h-6 rounded-full ${
                        newGoal.color === col ? 'ring-2 ring-offset-2 ring-white' : ''
                      }`}
                      style={{ backgroundColor: col }}
                      aria-label={`Select color ${col}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 text-sm glass-btn-ghost">
              Cancel
            </button>
            <button type="submit" disabled={savingGoal} className="px-5 py-2 text-sm glass-btn-primary disabled:opacity-50">
              {savingGoal ? 'Creating...' : 'Create Goal'}
            </button>
          </div>
        </form>
      )}

      {/* Goals CSS Masonry Grid */}
      {goals.length === 0 ? (
        <div className="glass-surface p-10 text-center text-sm text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant">
          No sinking funds yet. Create one for annual insurance, emergency corpus, or holiday savings.
        </div>
      ) : (
        <div className="columns-1 md:columns-2 xl:columns-3 gap-4 space-y-4 stagger-children">
          {goals.map((goal) => {
            const pacing = getGoalPacingBadge(goal.pacingStatus);
            return (
              <div
                key={goal.id}
                className="break-inside-avoid glass-surface p-4 sm:p-5 flex flex-col gap-4"
              >
                <div className="flex items-start gap-4">
                  <GoalProgressRing
                    percent={goal.progressPercent}
                    color={goal.color}
                    icon={goal.icon}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-base text-slate-900 dark:text-white glass:text-white truncate">
                        {goal.name}
                      </h3>
                      <KebabMenu
                        ariaLabel={`Actions for ${goal.name}`}
                        items={[
                          {
                            id: 'contribute',
                            label: 'Log Contribution',
                            icon: BanknotesIcon,
                            onClick: () => openContribute(goal),
                          },
                          {
                            id: 'delete',
                            label: 'Delete Goal',
                            icon: TrashIcon,
                            variant: 'danger',
                            dividerBefore: true,
                            onClick: () => handleDeleteGoal(goal),
                          },
                        ]}
                      />
                    </div>
                    <div className="mt-1">
                      <span className={`inline-flex px-2 py-0.5 rounded-md text-xs font-medium ${pacing.classes}`}>
                        {pacing.label}
                      </span>
                    </div>
                    <p className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white glass:text-white mt-2">
                      {formatIndianCurrency(goal.currentSaved)}{' '}
                      <span className="font-normal text-xs text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant">
                        of {formatIndianCurrency(goal.targetAmount)}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant mt-1">
                      Target: {formatTargetMonth(goal.targetDate)}
                      {goal.monthsRemaining !== null ? ` (${goal.monthsRemaining} mo left)` : ''}
                    </p>
                    {goal.requiredMonthlyContribution !== null && goal.remaining > 0 && (
                      <p className="text-xs font-medium text-teal-700 dark:text-sky-300 glass:text-sky-300 mt-1 tabular-nums">
                        Need {formatIndianCurrency(goal.requiredMonthlyContribution)}/mo
                        {goal.currentMonthContributed > 0
                          ? ` · ${formatIndianCurrency(goal.currentMonthContributed)} added this month`
                          : ''}
                      </p>
                    )}
                    {goal.note && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-300 mt-2 leading-relaxed">
                        {goal.note}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-200/70 dark:border-slate-700 glass:border-white/10">
                  <span className="text-xs text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant tabular-nums">
                    {goal.remaining > 0
                      ? `${formatIndianCurrency(goal.remaining)} remaining`
                      : 'Target reached!'}
                  </span>
                  <button
                    type="button"
                    onClick={() => openContribute(goal)}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white glass:bg-emerald-400/20 glass:text-emerald-200 glass:border glass:border-emerald-300/30 glass:hover:bg-emerald-400/30 transition"
                  >
                    + Contribute
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Contribution Responsive Sheet */}
      <ResponsiveSheet
        isOpen={Boolean(contributingGoal)}
        onClose={() => setContributingGoal(null)}
        title={contributingGoal ? `Contribute to ${contributingGoal.icon} ${contributingGoal.name}` : 'Contribute'}
        subtitle="Logs a linked Savings entry in your ledger and updates this goal's progress."
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setContributingGoal(null)}
              className="px-4 py-2 text-sm glass-btn-ghost"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="goal-contribute-form"
              disabled={submittingContrib}
              className="px-4 py-2 text-sm font-semibold glass-btn-primary disabled:opacity-50"
            >
              {submittingContrib ? 'Saving...' : 'Save Contribution'}
            </button>
          </div>
        }
      >
        <form id="goal-contribute-form" onSubmit={handleSubmitContribution} className="space-y-4">
          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-300 glass:text-glass-on-surface-variant mb-1">
              Amount (₹)
            </label>
            <input
              type="number"
              min="1"
              step="0.01"
              value={contribution.amount}
              onChange={(e) => setContribution({ ...contribution, amount: e.target.value })}
              className="w-full px-3 py-2 text-sm glass-input tabular-nums"
              autoFocus
              required
            />
          </div>
          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-300 glass:text-glass-on-surface-variant mb-1">
              Date
            </label>
            <input
              type="date"
              value={contribution.date}
              onChange={(e) => setContribution({ ...contribution, date: e.target.value })}
              className="w-full px-3 py-2 text-sm glass-input"
              required
            />
          </div>
          {accounts.length > 0 && (
            <div>
              <label className="block text-xs text-slate-600 dark:text-slate-300 glass:text-glass-on-surface-variant mb-1">
                From Account (optional)
              </label>
              <select
                value={contribution.accountId}
                onChange={(e) => setContribution({ ...contribution, accountId: e.target.value })}
                className="w-full px-3 py-2 text-sm glass-input"
              >
                <option value="">Not specified</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-300 glass:text-glass-on-surface-variant mb-1">
              Note (optional)
            </label>
            <input
              type="text"
              value={contribution.note}
              onChange={(e) => setContribution({ ...contribution, note: e.target.value })}
              className="w-full px-3 py-2 text-sm glass-input"
            />
          </div>
        </form>
      </ResponsiveSheet>
    </div>
  );
};

export default GoalsPage;
