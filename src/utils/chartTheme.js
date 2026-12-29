export const GLASS_EXPENSE_COLORS = Object.freeze([
  '#0D9488', // Teal 600
  '#2563EB', // Blue 600
  '#059669', // Emerald 600
  '#D97706', // Amber 600
  '#0284C7', // Sky 600
  '#E11D48', // Rose 600
  '#475569', // Slate 600
  '#0891B2', // Cyan 600
  '#65A30D', // Lime 600
  '#64748B', // Slate 500
]);

export const CLASSIC_GLASS_EXPENSE_COLORS = Object.freeze([
  '#818CF8', // Indigo 400
  '#34D399', // Emerald 400
  '#F472B6', // Pink 400
  '#38BDF8', // Sky 400
  '#FBBF24', // Amber 400
  '#A78BFA', // Violet 400
  '#FB7185', // Rose 400
  '#2DD4BF', // Teal 400
  '#C084FC', // Purple 400
  '#94A3B8', // Slate 400
]);

export function getChartTheme({ isGlass, darkMode, glassPalette = 'aurora', uiLook = 'new' }) {
  const isClassic = uiLook === 'classic';

  if (isGlass) {
    const accentStart = isClassic
      ? glassPalette === 'fintech'
        ? '#34D399'
        : '#C084FC'
      : glassPalette === 'fintech'
        ? '#10B981'
        : '#38BDF8';
    const accentStroke = isClassic
      ? glassPalette === 'fintech'
        ? '#6EE7B7'
        : '#E0E7FF'
      : glassPalette === 'fintech'
        ? '#34D399'
        : '#7DD3FC';
    return {
      gridStroke: 'rgba(255, 255, 255, 0.09)',
      axisStroke: 'rgba(203, 213, 225, 0.35)',
      tickFill: '#cbd5e1',
      legendColor: '#e2e8f0',
      sliceStroke: 'rgba(11, 19, 38, 0.55)',
      accentStroke,
      accentStart,
      tooltipStyle: {
        backgroundColor: 'rgba(15, 23, 42, 0.92)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        border: '1px solid rgba(255, 255, 255, 0.16)',
        borderRadius: isClassic ? '14px' : '12px',
        color: '#e2e8f0',
        boxShadow: '0 8px 24px -4px rgba(2, 6, 23, 0.42)',
      },
      tooltipItemStyle: { color: '#f8fafc', fontWeight: 600 },
      tooltipLabelStyle: { color: '#94a3b8', marginBottom: '4px', fontSize: '12px' },
    };
  }

  if (darkMode) {
    return {
      gridStroke: '#334155',
      axisStroke: '#64748B',
      tickFill: '#94A3B8',
      legendColor: '#CBD5E1',
      sliceStroke: '#1E293B',
      accentStroke: isClassic ? '#818CF8' : '#38BDF8',
      accentStart: isClassic ? '#6366F1' : '#0284C7',
      tooltipStyle: {
        backgroundColor: '#1E293B',
        border: '1px solid #334155',
        borderRadius: '10px',
        color: '#F1F5F9',
        boxShadow: '0 8px 20px -6px rgba(2, 6, 23, 0.45)',
      },
      tooltipItemStyle: { color: '#F8FAFC', fontWeight: 500 },
      tooltipLabelStyle: { color: '#94A3B8', marginBottom: '4px', fontSize: '12px' },
    };
  }

  return {
    gridStroke: '#E2E8F0',
    axisStroke: '#94A3B8',
    tickFill: '#475569',
    legendColor: '#334155',
    sliceStroke: '#FFFFFF',
    accentStroke: isClassic ? '#6366F1' : '#0F766E',
    accentStart: isClassic ? '#818CF8' : '#0D9488',
    tooltipStyle: {
      backgroundColor: '#FFFFFF',
      border: '1px solid #E2E8F0',
      borderRadius: '10px',
      color: '#0F172A',
      boxShadow: '0 8px 20px -6px rgba(15, 23, 42, 0.10)',
    },
    tooltipItemStyle: { color: '#0F172A', fontWeight: 500 },
    tooltipLabelStyle: { color: '#64748B', marginBottom: '4px', fontSize: '12px' },
  };
}
