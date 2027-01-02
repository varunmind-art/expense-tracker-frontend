import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  MagnifyingGlassIcon,
  SparklesIcon,
  ArrowRightIcon,
  PlusCircleIcon,
  ArrowDownTrayIcon,
  BuildingLibraryIcon,
} from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import api from '../../api/client';
import { useTheme } from '../../context/ThemeContext';
import { useViewNavigate } from '../../hooks/useViewNavigate';
import { PRIMARY_NAV_LINKS, SECONDARY_NAV_LINKS } from '../../utils/navigation';
import { parseQuickAdd, filterCommands } from '../../utils/quickAddParser';
import { groupCommandsBySection } from '../../utils/uiPrimitives';
import { formatIndianCurrency } from '../../utils/helpers';

const CommandPalette = () => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const previousFocusRef = useRef(null);
  const navigate = useViewNavigate();
  const { setTheme, setGlassPalette, setDashboardLook, livePulse, toggleLivePulse } = useTheme();

  const closePalette = () => {
    setOpen(false);
    const prev = previousFocusRef.current;
    previousFocusRef.current = null;
    if (prev && typeof prev.focus === 'function') {
      window.requestAnimationFrame(() => prev.focus());
    }
  };

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((prev) => {
          const next = !prev;
          if (next) {
            previousFocusRef.current = document.activeElement;
            setQuery('');
            setSelectedIndex(0);
          }
          return next;
        });
      } else if (event.key === 'Escape' && open) {
        event.preventDefault();
        closePalette();
      }
    };

    const onCustomOpen = () => {
      previousFocusRef.current = document.activeElement;
      setQuery('');
      setSelectedIndex(0);
      setOpen(true);
    };

    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('open-command-palette', onCustomOpen);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('open-command-palette', onCustomOpen);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      const raf = window.requestAnimationFrame(() => inputRef.current?.focus());
      return () => window.cancelAnimationFrame(raf);
    }
    return undefined;
  }, [open]);

  const parsedQuickAdd = useMemo(() => parseQuickAdd(query), [query]);

  const baseCommands = useMemo(() => {
    const navItems = [...PRIMARY_NAV_LINKS, ...SECONDARY_NAV_LINKS].map((link) => ({
      id: `nav:${link.path}`,
      group: 'Navigate',
      label: link.name,
      subtitle: link.description || `Open ${link.name}`,
      keywords: `${link.name} ${link.path} ${link.description || ''}`,
      run: () => navigate(link.path),
    }));

    const themeItems = [
      {
        id: 'theme:glass-aurora',
        group: 'Appearance',
        label: 'Switch to Glass · Ocean',
        subtitle: 'Slate ocean frosted glass theme',
        keywords: 'theme glass aurora ocean slate blue',
        run: () => {
          setTheme('glass');
          setGlassPalette('aurora');
        },
      },
      {
        id: 'theme:glass-fintech',
        group: 'Appearance',
        label: 'Switch to Glass · Fintech',
        subtitle: 'Deep navy & emerald frosted glass theme',
        keywords: 'theme glass fintech emerald navy teal',
        run: () => {
          setTheme('glass');
          setGlassPalette('fintech');
        },
      },
      {
        id: 'theme:dark',
        group: 'Appearance',
        label: 'Switch to Dark theme',
        subtitle: 'High-contrast dark mode',
        keywords: 'theme dark night mode',
        run: () => setTheme('dark'),
      },
      {
        id: 'theme:light',
        group: 'Appearance',
        label: 'Switch to Light theme',
        subtitle: 'Crisp daylight mode',
        keywords: 'theme light day mode',
        run: () => setTheme('light'),
      },
      {
        id: 'theme:look-new',
        group: 'Appearance',
        label: 'Switch to New Look dashboard',
        subtitle: 'Refined Ledger aesthetic with hairline grids & structured controls',
        keywords: 'look new dashboard ledger redesign modern',
        run: () => setDashboardLook('new'),
      },
      {
        id: 'theme:look-classic',
        group: 'Appearance',
        label: 'Switch to Classic Look dashboard',
        subtitle: 'Original Aurora gradients, glowing glass & classic KPI rail',
        keywords: 'look old classic dashboard aurora legacy original',
        run: () => setDashboardLook('classic'),
      },
      {
        id: 'theme:live-pulse',
        group: 'Appearance',
        label: livePulse ? 'Pause Live Energy Pulse' : 'Enable Live Energy Pulse',
        subtitle: 'Toggle ambient backdrop breathing & health mood',
        keywords: 'live pulse energy canvas breathe glow mood',
        run: () => toggleLivePulse(),
      },
    ];

    const quickActions = [
      {
        id: 'action:new-expense',
        group: 'Quick actions',
        label: 'Add expense or savings',
        subtitle: 'Open the transaction form (or type e.g. "350 coffee swiggy")',
        keywords: 'add new expense savings log transaction',
        run: () => navigate('/expenses?new=1', { focusHeading: false }),
      },
      {
        id: 'action:new-loan',
        group: 'Quick actions',
        label: 'Add a new loan',
        subtitle: 'Track a home, car, or personal loan & EMI schedule',
        keywords: 'add new loan emi mortgage debt',
        kind: 'loan',
        run: () => navigate('/loans/new'),
      },
      {
        id: 'action:export-csv',
        group: 'Quick actions',
        label: 'Export expenses as CSV',
        subtitle: 'Download your full transaction ledger spreadsheet',
        keywords: 'export csv download backup spreadsheet',
        kind: 'export',
        run: async () => {
          try {
            const res = await api.get('/export/csv', { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', 'expenses_export.csv');
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
            toast.success('CSV downloaded');
          } catch {
            toast.error('Export failed');
          }
        },
      },
      {
        id: 'action:payment-modes',
        group: 'Quick actions',
        label: 'Manage payment modes',
        subtitle: 'Add, rename, restyle, or delete saved payment modes',
        keywords: 'payment mode modes upi card cash wallet custom edit delete add',
        run: () => navigate('/accounts?tab=modes'),
      },
    ];

    return [...quickActions, ...navItems, ...themeItems];
  }, [navigate, setTheme, setGlassPalette, setDashboardLook, livePulse, toggleLivePulse]);

  const items = useMemo(() => {
    const filtered = filterCommands(query, baseCommands);
    if (!parsedQuickAdd) return filtered;

    const labelAmount = formatIndianCurrency(parseFloat(parsedQuickAdd.amount));
    const kindLabel = parsedQuickAdd.type === 'SAVINGS' ? 'Log savings' : 'Add expense';
    const metaParts = [];
    if (parsedQuickAdd.merchant) metaParts.push(`Merchant: ${parsedQuickAdd.merchant}`);
    if (parsedQuickAdd.note) metaParts.push(`Note: ${parsedQuickAdd.note}`);

    const quickAddItem = {
      id: 'quick-add-parsed',
      group: 'Quick-Add',
      isQuickAdd: true,
      label: `${kindLabel} · ${labelAmount}`,
      subtitle: metaParts.length > 0 ? metaParts.join(' · ') : 'Press Enter to pre-fill the form',
      run: () => {
        const params = new URLSearchParams();
        params.set('new', '1');
        params.set('amount', parsedQuickAdd.amount);
        params.set('type', parsedQuickAdd.type);
        if (parsedQuickAdd.merchant) params.set('merchant', parsedQuickAdd.merchant);
        if (parsedQuickAdd.note) params.set('note', parsedQuickAdd.note);
        navigate(`/expenses?${params.toString()}`, { focusHeading: false });
      },
    };

    return [quickAddItem, ...filtered.slice(0, 6)];
  }, [query, baseCommands, parsedQuickAdd, navigate]);

  const safeIndex = items.length > 0 ? Math.min(selectedIndex, items.length - 1) : 0;
  const groupedSections = useMemo(() => groupCommandsBySection(items), [items]);
  const activeOptionId = items[safeIndex] ? `cmd-opt-${items[safeIndex].id}` : undefined;

  const executeItem = (item) => {
    if (!item) return;
    previousFocusRef.current = null;
    setOpen(false);
    item.run();
  };

  const onInputKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (items.length > 0) setSelectedIndex((i) => (i + 1) % items.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (items.length > 0) setSelectedIndex((i) => (i - 1 + items.length) % items.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      executeItem(items[safeIndex]);
    }
  };

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 glass-scrim fade-scrim flex items-start justify-center pt-[12vh] px-4"
      onClick={closePalette}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette and quick add"
        className="w-full max-w-xl glass-surface-elevated spring-pop overflow-hidden border border-slate-200 dark:border-slate-700 glass:border-white/25"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search & Quick-Add Input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-700 glass:border-white/15">
          <MagnifyingGlassIcon className="h-5 w-5 text-slate-400 glass:text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="command-palette-listbox"
            aria-activedescendant={activeOptionId}
            aria-autocomplete="list"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={onInputKeyDown}
            placeholder='Type "350 coffee swiggy", "save 10000 sip", or jump anywhere…'
            aria-label="Command search or natural quick-add"
            className="w-full bg-transparent text-sm sm:text-base text-slate-900 dark:text-white glass:text-white placeholder:text-slate-400 glass:placeholder:text-slate-400 focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-md border border-slate-200 dark:border-slate-600 text-slate-500 dark:text-slate-400 glass:border-white/20 glass:text-slate-300">
            ESC
          </kbd>
        </div>

        {/* Grouped Results */}
        <div
          id="command-palette-listbox"
          role="listbox"
          aria-label="Command results"
          className="max-h-[55vh] overflow-y-auto p-2 space-y-3"
        >
          {items.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400 glass:text-slate-400">
              No matching commands. Try typing an amount like{' '}
              <span className="font-medium text-slate-700 dark:text-slate-200 glass:text-white">
                450 lunch zomato
              </span>
              .
            </div>
          ) : (
            groupedSections.map((section) => (
              <div key={section.group}>
                <p className="px-3 pb-1 text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">
                  {section.group}
                </p>
                <div className="space-y-0.5">
                  {section.items.map((item) => {
                    const active = item.flatIndex === safeIndex;
                    return (
                      <button
                        key={item.id}
                        id={`cmd-opt-${item.id}`}
                        role="option"
                        aria-selected={active}
                        type="button"
                        onMouseEnter={() => setSelectedIndex(item.flatIndex)}
                        onClick={() => executeItem(item)}
                        className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                          item.isQuickAdd
                            ? active
                              ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100 glass:bg-emerald-400/20 glass:text-white'
                              : 'bg-emerald-50/60 dark:bg-emerald-900/20 glass:bg-emerald-400/10 text-emerald-900 dark:text-emerald-200 glass:text-emerald-100'
                            : active
                              ? 'bg-teal-50 text-teal-900 dark:bg-teal-900/35 dark:text-white glass:bg-white/15 glass:text-white'
                              : 'text-slate-700 dark:text-slate-200 glass:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 glass:hover:bg-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {item.isQuickAdd ? (
                            <PlusCircleIcon className="h-5 w-5 text-emerald-600 dark:text-emerald-400 glass:text-emerald-300 shrink-0" />
                          ) : item.kind === 'export' ? (
                            <ArrowDownTrayIcon className="h-4 w-4 text-teal-600 dark:text-sky-400 glass:text-sky-300 shrink-0" />
                          ) : item.kind === 'loan' ? (
                            <BuildingLibraryIcon className="h-4 w-4 text-teal-600 dark:text-sky-400 glass:text-sky-300 shrink-0" />
                          ) : item.group === 'Appearance' ? (
                            <SparklesIcon className="h-4 w-4 text-teal-600 dark:text-sky-400 glass:text-sky-300 shrink-0" />
                          ) : (
                            <ArrowRightIcon className="h-4 w-4 opacity-60 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate">{item.label}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 truncate">
                              {item.subtitle}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer tip */}
        <div className="px-4 py-2 border-t border-gray-200 dark:border-gray-700 glass:border-white/10 flex items-center justify-between text-[11px] text-gray-400 dark:text-gray-500 glass:text-glass-on-surface-variant">
          <span>Tip: prefix with &ldquo;save&rdquo; for savings or &ldquo;@brand&rdquo; for merchant</span>
          <span className="hidden sm:inline">↑↓ to navigate · ↵ to run</span>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default CommandPalette;
