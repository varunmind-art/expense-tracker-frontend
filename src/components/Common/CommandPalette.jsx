import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MagnifyingGlassIcon, SparklesIcon, ArrowRightIcon, PlusCircleIcon } from '@heroicons/react/24/outline';
import { useTheme } from '../../context/ThemeContext';
import { useViewNavigate } from '../../hooks/useViewNavigate';
import { PRIMARY_NAV_LINKS, SECONDARY_NAV_LINKS } from '../../utils/navigation';
import { parseQuickAdd, filterCommands } from '../../utils/quickAddParser';
import { formatIndianCurrency } from '../../utils/helpers';

const CommandPalette = () => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const navigate = useViewNavigate();
  const { setTheme, setGlassPalette, livePulse, toggleLivePulse } = useTheme();

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((prev) => {
          const next = !prev;
          if (next) {
            setQuery('');
            setSelectedIndex(0);
          }
          return next;
        });
      } else if (event.key === 'Escape' && open) {
        event.preventDefault();
        setOpen(false);
      }
    };

    const onCustomOpen = () => {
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
        label: 'Switch to Glass · Aurora',
        subtitle: 'Indigo, violet & pink frosted glass theme',
        keywords: 'theme glass aurora purple pink violet',
        run: () => {
          setTheme('glass');
          setGlassPalette('aurora');
        },
      },
      {
        id: 'theme:glass-fintech',
        group: 'Appearance',
        label: 'Switch to Glass · Fintech',
        subtitle: 'Deep navy, indigo & emerald frosted glass theme',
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
        id: 'theme:live-pulse',
        group: 'Appearance',
        label: livePulse ? 'Pause Live Energy Pulse' : 'Enable Live Energy Pulse',
        subtitle: 'Toggle ambient backdrop breathing & health mood',
        keywords: 'live pulse energy canvas breathe glow mood',
        run: () => toggleLivePulse(),
      },
    ];

    const quickAction = {
      id: 'action:new-expense',
      group: 'Quick actions',
      label: 'Add expense or savings',
      subtitle: 'Open the transaction form (or type e.g. "350 coffee swiggy")',
      keywords: 'add new expense savings log transaction',
      run: () => navigate('/expenses?new=1', { focusHeading: false }),
    };

    const manageModesAction = {
      id: 'action:payment-modes',
      group: 'Quick actions',
      label: 'Manage payment modes',
      subtitle: 'Add, rename, restyle, or delete saved payment modes',
      keywords: 'payment mode modes upi card cash wallet custom edit delete add',
      run: () => navigate('/accounts?tab=modes'),
    };

    return [quickAction, manageModesAction, ...navItems, ...themeItems];
  }, [navigate, setTheme, setGlassPalette, livePulse, toggleLivePulse]);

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

  const executeItem = (item) => {
    if (!item) return;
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
      onClick={() => setOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette and quick add"
        className="w-full max-w-xl glass-surface-elevated spring-pop overflow-hidden border border-gray-200 dark:border-gray-700 glass:border-white/25"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search & Quick-Add Input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-gray-200 dark:border-gray-700 glass:border-white/15">
          <MagnifyingGlassIcon className="h-5 w-5 text-gray-400 glass:text-glass-on-surface-variant shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={onInputKeyDown}
            placeholder='Type "350 coffee swiggy", "save 10000 sip", or jump anywhere…'
            aria-label="Command search or natural quick-add"
            className="w-full bg-transparent text-sm sm:text-base text-gray-900 dark:text-white glass:text-white placeholder:text-gray-400 glass:placeholder:text-white/45 focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-md border border-gray-200 dark:border-gray-600 text-gray-500 dark:text-gray-400 glass:border-white/20 glass:text-white/65">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {items.length === 0 ? (
            <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
              No matching commands. Try typing an amount like{' '}
              <span className="font-medium text-gray-700 dark:text-gray-200 glass:text-white">
                450 lunch zomato
              </span>
              .
            </div>
          ) : (
            items.map((item, idx) => {
              const active = idx === safeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => executeItem(item)}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                    item.isQuickAdd
                      ? active
                        ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100 glass:bg-emerald-400/20 glass:text-white glass:ring-1 glass:ring-emerald-300/40'
                        : 'bg-emerald-50/60 dark:bg-emerald-900/20 glass:bg-emerald-400/10 text-emerald-900 dark:text-emerald-200 glass:text-emerald-100'
                      : active
                        ? 'bg-blue-50 text-blue-900 dark:bg-blue-900/40 dark:text-white glass:bg-white/15 glass:text-white'
                        : 'text-gray-700 dark:text-gray-200 glass:text-glass-on-surface hover:bg-gray-100 dark:hover:bg-gray-700/70 glass:hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {item.isQuickAdd ? (
                      <PlusCircleIcon className="h-5 w-5 text-emerald-600 dark:text-emerald-400 glass:text-emerald-300 shrink-0" />
                    ) : item.group === 'Appearance' ? (
                      <SparklesIcon className="h-4 w-4 text-indigo-500 dark:text-indigo-400 glass:text-violet-300 shrink-0" />
                    ) : (
                      <ArrowRightIcon className="h-4 w-4 opacity-60 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{item.label}</div>
                      <div className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant truncate">
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-medium opacity-65 shrink-0">{item.group}</span>
                </button>
              );
            })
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
