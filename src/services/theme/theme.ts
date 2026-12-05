export type AppTheme = {
  paper: string;
  accent: string;
  ink: string;
};

export const defaultTheme: AppTheme = {
  paper: '#f7f6f3',
  accent: '#d9433f',
  ink: '#161616',
};

const COLOR_PATTERN = /^#[0-9a-f]{6}$/i;

export function normalizeTheme(value: Partial<AppTheme>): AppTheme {
  return {
    paper: COLOR_PATTERN.test(value.paper ?? '') ? value.paper! : defaultTheme.paper,
    accent: COLOR_PATTERN.test(value.accent ?? '') ? value.accent! : defaultTheme.accent,
    ink: COLOR_PATTERN.test(value.ink ?? '') ? value.ink! : defaultTheme.ink,
  };
}

export function applyTheme(value: Partial<AppTheme>): AppTheme {
  const theme = normalizeTheme(value);
  const root = document.documentElement;
  root.style.setProperty('--paper', theme.paper);
  root.style.setProperty('--accent', theme.accent);
  root.style.setProperty('--ink', theme.ink);
  root.style.setProperty('--ink-muted', `color-mix(in srgb, ${theme.ink} 48%, ${theme.paper})`);
  root.style.setProperty('--line', `color-mix(in srgb, ${theme.ink} 20%, transparent)`);
  root.style.setProperty('--surface', `color-mix(in srgb, ${theme.paper} 78%, white)`);
  return theme;
}
