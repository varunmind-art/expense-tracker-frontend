import { useMemo, useState } from 'react';
import {
  Combobox,
  ComboboxButton,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
} from '@headlessui/react';
import {
  CheckIcon,
  ChevronUpDownIcon,
  PlusIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { filterComboboxOptions } from '../../utils/uiPrimitives';

/**
 * Searchable Combobox built on @headlessui/react with viewport-safe portaled dropdown.
 * Supports flat or grouped options, keyboard navigation, clearable empty state,
 * and optional inline creation (`allowCreate`).
 */
const SearchableCombobox = ({
  options = [],
  value = '',
  onChange,
  placeholder = 'Search or select…',
  emptyOptionLabel = '',
  allowCreate = false,
  createPrefix = 'Use',
  clearable = true,
  disabled = false,
  ariaLabel,
  id,
  className = '',
}) => {
  const [query, setQuery] = useState('');

  const selectedOption = useMemo(() => {
    if (!value) return null;
    const found = options.find((opt) => opt.value === value);
    if (found) return found;
    return { value, label: value };
  }, [options, value]);

  const { matches, createOption } = useMemo(
    () => filterComboboxOptions(options, query, { allowCreate }),
    [options, query, allowCreate]
  );

  const groupedMatches = useMemo(() => {
    const hasGroups = matches.some((m) => Boolean(m.group));
    if (!hasGroups) return [{ group: null, items: matches }];
    const buckets = [];
    const map = new Map();
    matches.forEach((item) => {
      const key = item.group || 'Other';
      let bucket = map.get(key);
      if (!bucket) {
        bucket = { group: key, items: [] };
        map.set(key, bucket);
        buckets.push(bucket);
      }
      bucket.items.push(item);
    });
    return buckets;
  }, [matches]);

  const handleSelect = (opt) => {
    setQuery('');
    if (!opt) {
      onChange?.('');
      return;
    }
    onChange?.(opt.value);
  };

  return (
    <div className={`relative ${className}`}>
      <Combobox
        value={selectedOption}
        onChange={handleSelect}
        onClose={() => setQuery('')}
        disabled={disabled}
      >
        <div className="relative">
          <ComboboxInput
            id={id}
            aria-label={ariaLabel}
            displayValue={(opt) => (opt ? opt.label : '')}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={placeholder}
            className="w-full px-3 py-2 pr-14 text-sm glass-input truncate"
          />

          <div className="absolute inset-y-0 right-0 flex items-center gap-0.5 pr-1.5">
            {clearable && value && !disabled && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setQuery('');
                  onChange?.('');
                }}
                aria-label={`Clear ${ariaLabel || 'selection'}`}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white glass:text-slate-400 glass:hover:text-white"
              >
                <XMarkIcon className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <ComboboxButton
              aria-label={`Toggle ${ariaLabel || 'options'}`}
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white glass:text-slate-400 glass:hover:text-white"
            >
              <ChevronUpDownIcon className="h-4 w-4" aria-hidden="true" />
            </ComboboxButton>
          </div>
        </div>

        <ComboboxOptions
          anchor={{ to: 'bottom start', gap: 6, padding: 12 }}
          className="z-[70] w-[var(--input-width)] min-w-[200px] max-h-64 overflow-y-auto glass-surface-elevated spring-pop p-1.5 focus:outline-none empty:invisible"
        >
          {emptyOptionLabel && !query.trim() && (
            <ComboboxOption
              value={null}
              className="group flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-sm cursor-pointer select-none text-slate-600 dark:text-slate-300 glass:text-slate-300 data-[focus]:bg-slate-100 dark:data-[focus]:bg-slate-700/70 glass:data-[focus]:bg-white/10"
            >
              <span>{emptyOptionLabel}</span>
              {!value && <CheckIcon className="h-4 w-4 text-teal-600 dark:text-sky-400" />}
            </ComboboxOption>
          )}

          {createOption && (
            <ComboboxOption
              value={createOption}
              className="group flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm font-medium cursor-pointer select-none text-teal-700 dark:text-sky-300 glass:text-sky-300 data-[focus]:bg-teal-50 dark:data-[focus]:bg-sky-500/15 glass:data-[focus]:bg-white/12"
            >
              <PlusIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {createPrefix} &ldquo;{createOption.label}&rdquo;
              </span>
            </ComboboxOption>
          )}

          {matches.length === 0 && !createOption ? (
            <div className="px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
              No matches for &ldquo;{query}&rdquo;
            </div>
          ) : (
            groupedMatches.map((section) => (
              <div key={section.group || '__ungrouped__'} className={section.group ? 'mt-1 first:mt-0' : ''}>
                {section.group && (
                  <p className="px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">
                    {section.group}
                  </p>
                )}
                {section.items.map((opt) => (
                  <ComboboxOption
                    key={opt.value}
                    value={opt}
                    className="group flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-sm cursor-pointer select-none text-slate-800 dark:text-slate-100 glass:text-slate-100 data-[focus]:bg-teal-50 data-[focus]:text-teal-900 dark:data-[focus]:bg-slate-700/80 dark:data-[focus]:text-white glass:data-[focus]:bg-white/12 glass:data-[focus]:text-white"
                  >
                    <span className="flex items-center gap-2 min-w-0 truncate">
                      {opt.prefix && (
                        <span aria-hidden="true" className="shrink-0">
                          {opt.prefix}
                        </span>
                      )}
                      <span className="truncate">{opt.label}</span>
                      {opt.badge && (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 glass:text-slate-400 shrink-0">
                          {opt.badge}
                        </span>
                      )}
                    </span>
                    <CheckIcon
                      className="h-4 w-4 shrink-0 text-teal-600 dark:text-sky-400 glass:text-sky-300 opacity-0 group-data-[selected]:opacity-100"
                      aria-hidden="true"
                    />
                  </ComboboxOption>
                ))}
              </div>
            ))
          )}
        </ComboboxOptions>
      </Combobox>
    </div>
  );
};

export default SearchableCombobox;
