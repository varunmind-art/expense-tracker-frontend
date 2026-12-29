import { SunIcon, MoonIcon, SparklesIcon } from '@heroicons/react/24/outline';
import { useTheme } from '../../context/ThemeContext';

const THEME_OPTIONS = [
  { key: 'light', label: 'Light', icon: SunIcon },
  { key: 'dark', label: 'Dark', icon: MoonIcon },
  { key: 'glass', label: 'Glass', icon: SparklesIcon },
];

const ThemeToggle = ({ showLabels = false }) => {
  const {
    theme,
    setTheme,
    isGlass,
    glassPalette,
    setGlassPalette,
    isClassicLook,
    livePulse,
    toggleLivePulse,
  } = useTheme();
  const labelClass = showLabels ? 'inline' : 'hidden xl:inline';
  const paletteLabelClass = showLabels ? 'inline' : 'hidden 2xl:inline';
  const paletteOptions = [
    {
      key: 'aurora',
      label: isClassicLook ? 'Aurora' : 'Ocean',
      title: isClassicLook
        ? 'Aurora palette (Indigo · Violet · Pink)'
        : 'Slate Ocean glass backdrop',
      swatch: isClassicLook
        ? 'bg-gradient-to-tr from-blue-600 via-purple-600 to-pink-500'
        : 'bg-sky-600',
    },
    {
      key: 'fintech',
      label: 'Fintech',
      title: 'Fintech Emerald glass backdrop',
      swatch: 'bg-emerald-600',
    },
  ];

  return (
    <div className="flex items-center gap-2">
      <div
        role="group"
        aria-label="Theme selector"
        className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 glass:bg-white/[0.06] glass:border-white/15"
      >
        {THEME_OPTIONS.map((option) => {
          const Icon = option.icon;
          const active = theme === option.key;
          return (
            <button
              key={option.key}
              type="button"
              onClick={() => setTheme(option.key)}
              aria-pressed={active}
              title={`${option.label} theme`}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium transition-colors ${
                active
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white glass:bg-white glass:text-slate-900'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white glass:text-slate-300 glass:hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className={labelClass}>{option.label}</span>
            </button>
          );
        })}
      </div>

      {isGlass && (
        <div
          role="group"
          aria-label="Glass backdrop palette"
          className="inline-flex items-center p-1 rounded-lg bg-white/[0.06] border border-white/15"
        >
          {paletteOptions.map((option) => {
            const active = glassPalette === option.key;
            return (
              <button
                key={option.key}
                type="button"
                onClick={() => setGlassPalette(option.key)}
                aria-pressed={active}
                title={option.title}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium transition-colors ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${option.swatch}`}
                  aria-hidden="true"
                />
                <span className={paletteLabelClass}>{option.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={toggleLivePulse}
            aria-pressed={livePulse}
            title={
              livePulse
                ? 'Live mood tint on — subtle backdrop shifts with monthly health'
                : 'Live mood tint off — static backdrop'
            }
            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium transition-colors ${
              livePulse
                ? 'bg-emerald-400/20 text-emerald-200'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                livePulse ? 'bg-emerald-400' : 'bg-white/35'
              }`}
              aria-hidden="true"
            />
            <span className={paletteLabelClass}>Pulse</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default ThemeToggle;
