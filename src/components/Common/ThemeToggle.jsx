import { SunIcon, MoonIcon, SparklesIcon } from '@heroicons/react/24/outline';
import { useTheme } from '../../context/ThemeContext';

const THEME_OPTIONS = [
  { key: 'light', label: 'Light', icon: SunIcon },
  { key: 'dark', label: 'Dark', icon: MoonIcon },
  { key: 'glass', label: 'Glass', icon: SparklesIcon },
];

const PALETTE_OPTIONS = [
  {
    key: 'aurora',
    label: 'Aurora',
    title: 'Aurora palette (Indigo · Violet · Pink)',
    swatch: 'from-blue-600 via-purple-600 to-pink-500',
  },
  {
    key: 'fintech',
    label: 'Fintech',
    title: 'Fintech palette (Deep Navy · Indigo · Emerald)',
    swatch: 'from-slate-800 via-indigo-700 to-emerald-500',
  },
];

const ThemeToggle = ({ showLabels = false }) => {
  const { theme, setTheme, isGlass, glassPalette, setGlassPalette, livePulse, toggleLivePulse } =
    useTheme();
  const labelClass = showLabels ? 'inline' : 'hidden xl:inline';
  const paletteLabelClass = showLabels ? 'inline' : 'hidden 2xl:inline';

  return (
    <div className="flex items-center gap-1.5">
      <div
        role="group"
        aria-label="Theme selector"
        className="inline-flex items-center p-0.5 rounded-full bg-gray-100 dark:bg-gray-700/80 glass:bg-white/10 glass:border glass:border-white/20 glass:backdrop-blur-md"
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
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium transition ${
                active
                  ? 'bg-white text-blue-600 shadow-sm dark:bg-gray-900 dark:text-blue-400 glass:bg-white glass:text-[#2f3131] glass:shadow'
                  : 'text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white glass:text-white/75 glass:hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span className={labelClass}>{option.label}</span>
            </button>
          );
        })}
      </div>

      {isGlass && (
        <div
          role="group"
          aria-label="Glass backdrop palette"
          className="inline-flex items-center p-0.5 rounded-full bg-white/10 border border-white/20 backdrop-blur-md"
        >
          {PALETTE_OPTIONS.map((option) => {
            const active = glassPalette === option.key;
            return (
              <button
                key={option.key}
                type="button"
                onClick={() => setGlassPalette(option.key)}
                aria-pressed={active}
                title={option.title}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium transition ${
                  active
                    ? 'bg-white/20 text-white shadow-sm'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                <span
                  className={`h-2.5 w-2.5 rounded-full bg-gradient-to-tr ${option.swatch} ring-1 ring-white/40`}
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
                ? 'Live Energy Pulse on — backdrop shifts with your monthly health'
                : 'Live Energy Pulse off — static backdrop'
            }
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium transition ${
              livePulse
                ? 'bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/35'
                : 'text-white/55 hover:text-white'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                livePulse ? 'bg-emerald-300 animate-pulse' : 'bg-white/40'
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
