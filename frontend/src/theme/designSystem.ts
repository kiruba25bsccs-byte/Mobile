export type ColorPalette = {
  background: string;
  surface: string;
  surfaceElevated: string;
  primary: string;
  primaryDark: string;
  primarySoft: string;
  textPrimary: string;
  textSecondary: string;
  border: string;
  successBg: string;
  successText: string;
  warningBg: string;
  warningText: string;
  errorBg: string;
  errorText: string;
  focusRing: string;
};

export const lightPalette: ColorPalette = {
  background: '#F4F8F9',
  surface: '#FFFFFF',
  surfaceElevated: '#F9FCFC',
  primary: '#126E79',
  primaryDark: '#0B4A52',
  primarySoft: '#E2F1F3',
  textPrimary: '#102427',
  textSecondary: '#476166',
  border: '#D5E2E5',
  successBg: '#D8F5E5',
  successText: '#0E5A36',
  warningBg: '#FFF1CC',
  warningText: '#7A4F01',
  errorBg: '#FDE2E1',
  errorText: '#8E1D1A',
  focusRing: '#0B4A52',
};

export const highContrastPalette: ColorPalette = {
  background: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceElevated: '#F2F2F2',
  primary: '#000000',
  primaryDark: '#000000',
  primarySoft: '#E6E6E6',
  textPrimary: '#000000',
  textSecondary: '#1F1F1F',
  border: '#000000',
  successBg: '#D4F5DD',
  successText: '#003D18',
  warningBg: '#FFF0B3',
  warningText: '#4D3300',
  errorBg: '#FFD6D6',
  errorText: '#660000',
  focusRing: '#0000FF',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 18,
  pill: 999,
} as const;

export const touchTarget = {
  minHeight: 48,
} as const;

export const breakpoints = {
  tablet: 768,
  desktop: 1024,
} as const;
