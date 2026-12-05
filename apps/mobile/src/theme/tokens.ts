export type ThemePreference = 'system' | 'light' | 'dark';
export type ColorMode = 'light' | 'dark';

const commonColors = { hero: '#075A3D', heroMid: '#0E6C40', heroEnd: '#15803D', onHero: '#FFFFFF', heroMuted: '#DCFCE7', gold: '#DCFCE7',
  blue: '#2563EB', purple: '#9333EA', amber: '#F59E0B', fresh: '#22C55E', error: '#EF4444' };
export const palettes = {
  light: {
    ...commonColors, background: '#F8FAFC', surface: '#FFFFFF', surfaceAlt: '#F1F5F9',
    text: '#0F172A', muted: '#475569', border: '#E2E8F0',
    action: '#15803D', actionMid: '#107A39', actionEnd: '#096735', onAction: '#FFFFFF', accentSurface: '#DCFCE7', onAccent: '#166534',
    focus: '#15803D', danger: '#B91C1C', mint: '#DCFCE7', onMint: '#166534',
  },
  dark: {
    ...commonColors, background: '#0F172A', surface: '#1E293B', surfaceAlt: '#253247',
    text: '#F8FAFC', muted: '#CBD5E1', border: '#334155',
    action: '#22C55E', actionMid: '#38CE6C', actionEnd: '#4ADE80', onAction: '#052E16', accentSurface: '#163C2D', onAccent: '#BBF7D0',
    focus: '#22C55E', danger: '#FCA5A5', mint: '#163C2D', onMint: '#BBF7D0',
  },
} as const;
export type Palette = { [Key in keyof typeof palettes.light]: string };
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radii = { sm: 14, card: 16, pill: 999 } as const;

export function resolveColorMode(preference: ThemePreference, system: ColorMode | null | undefined): ColorMode {
  return preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
}

export const typography = { family: 'System', body: 15, caption: 12, title: 28 } as const;
export const shadows = { card: { shadowColor: '#0F172A', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 8, elevation: 1 } } as const;
