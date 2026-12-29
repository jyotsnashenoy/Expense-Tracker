export const lightColors = {
  background: '#F6F7F9',
  surface: '#FFFFFF',
  fill: '#EEF0F4',
  border: '#E3E7ED',
  pressed: '#DCE1E8',
  textPrimary: '#1F2933',
  textSecondary: '#596270',
  charcoal: '#1F2933',
  onCharcoal: '#FFFFFF',
  expense: '#E53935',
  warning: '#F59E0B',
  tabActive: '#0F766E',
  fabBg: '#1F2933',
  fabIcon: '#FFFFFF',
  summaryCard: '#1F2933',
  summaryBorder: '#1F2933',
  progressFill: '#FFFFFF',
};

export const darkColors = {
  background: '#0F1318',
  surface: '#181E26',
  fill: '#222B36',
  border: '#2A333F',
  pressed: '#2A333F',
  textPrimary: '#F3F4F6',
  textSecondary: '#A0A9B8',
  charcoal: '#F3F4F6',
  onCharcoal: '#0F1318',
  expense: '#FF6B6B',
  warning: '#F59E0B',
  tabActive: '#2DD4BF',
  fabBg: '#2DD4BF',
  fabIcon: '#0F1318',
  summaryCard: '#222B36',
  summaryBorder: '#2A333F',
  progressFill: '#2DD4BF',
};

const DARK_CATEGORY_COLORS = {
  '#7E57C2': '#A78BFA',
  '#42A5F5': '#60A5FA',
  '#FF7043': '#FF8A65',
  '#66BB6A': '#81C784',
  '#EC407A': '#F472B6',
  '#78909C': '#94A3B8',
};

export const getCategoryColor = (hex, isDark) =>
  isDark && hex ? DARK_CATEGORY_COLORS[hex.toUpperCase()] || hex : hex;

export const colors = lightColors;

export const fonts = {
  regular: { fontFamily: 'Geist-Regular' },
  semibold: { fontFamily: 'Geist-SemiBold' },
  bold: { fontFamily: 'Geist-Bold' },
};

export const TEXT_SCALES = {
  small: 0.9,
  default: 1,
  large: 1.15,
};

export const scaleType = (scale = 1) => {
  const s = (n) => Math.max(12, Math.round(n * scale));
  return {
    xs: s(12),
    sm: s(13),
    body: s(15),
    title: s(16),
    stat: s(18),
    heading: s(22),
    display: s(24),
    hero: s(32),
    amount: s(40),
  };
};

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24 };
export const radius = { input: 12, card: 16, chip: 20, button: 28 };
export const type = {
  sm: 13,
  body: 15,
  title: 16,
  stat: 18,
  heading: 22,
  hero: 32,
};

export const CURRENCY = '₹';

export const numeric = { fontVariant: ['tabular-nums'] };

export const formatMoney = (n) => {
  const isWhole = Number.isInteger(n);
  return `${CURRENCY}${n.toLocaleString('en-IN', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
};