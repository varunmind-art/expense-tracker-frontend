export const GLASS_EXPENSE_COLORS = Object.freeze([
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

export function getChartTheme({ isGlass, darkMode, glassPalette = 'aurora' }) {
  if (isGlass) {
    const accentStart = glassPalette === 'fintech' ? '#34D399' : '#C084FC';
    const accentStroke = glassPalette === 'fintech' ? '#6EE7B7' : '#E0E7FF';
    return {
      gridStroke: 'rgba(255, 255, 255, 0.10)',
      axisStroke: 'rgba(218, 226, 253, 0.45)',
      tickFill: '#c4c7c8',
      legendColor: '#dae2fd',
      sliceStroke: 'rgba(11, 19, 38, 0.45)',
      accentStroke,
      accentStart,
      tooltipStyle: {
        backgroundColor: 'rgba(19, 27, 46, 0.90)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        border: '1px solid rgba(255, 255, 255, 0.22)',
        borderRadius: '14px',
        color: '#dae2fd',
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
      },
      tooltipItemStyle: { color: '#ffffff', fontWeight: 600 },
      tooltipLabelStyle: { color: '#c4c7c8', marginBottom: '4px', fontSize: '12px' },
    };
  }

  if (darkMode) {
    return {
      gridStroke: '#374151',
      axisStroke: '#6B7280',
      tickFill: '#9CA3AF',
      legendColor: '#D1D5DB',
      sliceStroke: '#1F2937',
      accentStroke: '#818CF8',
      accentStart: '#6366F1',
      tooltipStyle: {
        backgroundColor: '#1F2937',
        border: '1px solid #374151',
        borderRadius: '8px',
        color: '#F3F4F6',
      },
      tooltipItemStyle: { color: '#F9FAFB' },
      tooltipLabelStyle: { color: '#9CA3AF' },
    };
  }

  return {
    gridStroke: '#E5E7EB',
    axisStroke: '#9CA3AF',
    tickFill: '#4B5563',
    legendColor: '#374151',
    sliceStroke: '#FFFFFF',
    accentStroke: '#6366F1',
    accentStart: '#818CF8',
    tooltipStyle: {
      backgroundColor: '#FFFFFF',
      border: '1px solid #E5E7EB',
      borderRadius: '8px',
      color: '#111827',
    },
    tooltipItemStyle: { color: '#111827' },
    tooltipLabelStyle: { color: '#6B7280' },
  };
}
