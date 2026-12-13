export type AppTheme = {
  paper: string;
  accent: string;
  ink: string;
};

export type RadiusToken = 'none' | 'soft' | 'round';
export type BorderToken = 'hair' | 'ink' | 'heavy';
export type TextureToken = 'plain' | 'grain' | 'grid' | 'wash';
export type FontToken = 'product' | 'serif' | 'mono';
export type WallpaperToken = 'void' | 'lattice' | 'tide' | 'constellation';
export type DeskShellToken = 'pin' | 'starfield';
export type DeskFillToken = 'empty' | 'furnished';

export type WorldTheme = {
  paper: string;
  surface: string;
  accent: string;
  ink: string;
  inkMuted: string;
  line: string;
  radius: RadiusToken;
  border: BorderToken;
  texture: TextureToken;
  font: FontToken;
  wallpaper: WallpaperToken;
  shell: DeskShellToken;
  fill: DeskFillToken;
};

export const defaultTheme: AppTheme = {
  paper: '#f7f6f3',
  accent: '#d9433f',
  ink: '#161616',
};

const COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const RADII: RadiusToken[] = ['none', 'soft', 'round'];
const BORDERS: BorderToken[] = ['hair', 'ink', 'heavy'];
const TEXTURES: TextureToken[] = ['plain', 'grain', 'grid', 'wash'];
const FONTS: FontToken[] = ['product', 'serif', 'mono'];
const WALLS: WallpaperToken[] = ['void', 'lattice', 'tide', 'constellation'];
const SHELLS: DeskShellToken[] = ['pin', 'starfield'];
const FILLS: DeskFillToken[] = ['empty', 'furnished'];

function hex(value: string | undefined, fallback: string) {
  return COLOR_PATTERN.test(value ?? '') ? value! : fallback;
}

function mix(ink: string, paper: string, amount: number) {
  return `color-mix(in srgb, ${ink} ${amount}%, ${paper})`;
}

function mixHex(a: string, b: string, amount: number) {
  const parse = (value: string) => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16));
  const left = parse(hex(a, defaultTheme.ink));
  const right = parse(hex(b, defaultTheme.paper));
  const t = amount / 100;
  const ch = (i: number) => Math.round(left[i] * t + right[i] * (1 - t)).toString(16).padStart(2, '0');
  return `#${ch(0)}${ch(1)}${ch(2)}`;
}

export function normalizeTheme(value: Partial<AppTheme>): AppTheme {
  return {
    paper: hex(value.paper, defaultTheme.paper),
    accent: hex(value.accent, defaultTheme.accent),
    ink: hex(value.ink, defaultTheme.ink),
  };
}

export function worldThemeFromGlobal(value: Partial<AppTheme>): WorldTheme {
  const theme = normalizeTheme(value);
  return {
    paper: theme.paper,
    accent: theme.accent,
    ink: theme.ink,
    surface: mixHex(theme.paper, '#ffffff', 78),
    inkMuted: mixHex(theme.ink, theme.paper, 48),
    line: mixHex(theme.ink, theme.paper, 18),
    radius: 'none',
    border: 'ink',
    texture: 'grain',
    font: 'product',
    wallpaper: 'void',
    shell: 'pin',
    fill: 'empty',
  };
}

export function normalizeWorldTheme(value: Partial<WorldTheme> | Partial<AppTheme> | undefined): WorldTheme {
  const base = worldThemeFromGlobal(value ?? {});
  const next = (value ?? {}) as Partial<WorldTheme>;
  return {
    ...base,
    paper: hex(next.paper, base.paper),
    accent: hex(next.accent, base.accent),
    ink: hex(next.ink, base.ink),
    surface: hex(next.surface, base.surface),
    inkMuted: hex(next.inkMuted, base.inkMuted),
    line: hex(next.line, base.line),
    radius: RADII.includes(next.radius as RadiusToken) ? (next.radius as RadiusToken) : base.radius,
    border: BORDERS.includes(next.border as BorderToken) ? (next.border as BorderToken) : base.border,
    texture: TEXTURES.includes(next.texture as TextureToken) ? (next.texture as TextureToken) : base.texture,
    font: FONTS.includes(next.font as FontToken) ? (next.font as FontToken) : base.font,
    wallpaper: WALLS.includes(next.wallpaper as WallpaperToken) ? (next.wallpaper as WallpaperToken) : base.wallpaper,
    shell: SHELLS.includes(next.shell as DeskShellToken) ? (next.shell as DeskShellToken) : base.shell,
    fill: FILLS.includes(next.fill as DeskFillToken) ? (next.fill as DeskFillToken) : base.fill,
  };
}

function fontStack(token: FontToken) {
  if (token === 'serif') return '"Noto Serif SC","Songti SC",serif';
  if (token === 'mono') return 'ui-monospace,SFMono-Regular,Menlo,monospace';
  return '"Inter Tight","Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
}

function radiusValue(token: RadiusToken) {
  if (token === 'soft') return '12px';
  if (token === 'round') return '999px';
  return '0px';
}

function borderValue(token: BorderToken) {
  if (token === 'hair') return '1px';
  if (token === 'heavy') return '3px';
  return '1.5px';
}

export function applyTheme(value: Partial<AppTheme>): AppTheme {
  const theme = normalizeTheme(value);
  const root = document.documentElement;
  root.style.setProperty('--paper', theme.paper);
  root.style.setProperty('--accent', theme.accent);
  root.style.setProperty('--ink', theme.ink);
  root.style.setProperty('--ink-muted', mix(theme.ink, theme.paper, 48));
  root.style.setProperty('--line', mix(theme.ink, 'transparent', 20));
  root.style.setProperty('--surface', mix(theme.paper, '#ffffff', 78));
  root.style.setProperty('--edge-shape', '0px');
  root.style.removeProperty('--border-width');
  root.style.removeProperty('--font-display');
  root.style.removeProperty('--font-body');
  root.removeAttribute('data-world-texture');
  root.removeAttribute('data-world-wallpaper');
  root.removeAttribute('data-world-shell');
  root.removeAttribute('data-world-fill');
  return theme;
}

export function invertWorldPolarity(theme: WorldTheme): WorldTheme {
  const paper = theme.ink;
  const ink = theme.paper;
  return normalizeWorldTheme({
    ...theme,
    paper,
    ink,
    surface: mixHex(paper, ink, 92),
    inkMuted: mixHex(ink, paper, 48),
    line: mixHex(ink, paper, 18),
  });
}

export function applyWorldTheme(value: Partial<WorldTheme> | Partial<AppTheme> | undefined): WorldTheme {
  const theme = normalizeWorldTheme(value);
  const root = document.documentElement;
  root.style.setProperty('--paper', theme.paper);
  root.style.setProperty('--accent', theme.accent);
  root.style.setProperty('--ink', theme.ink);
  root.style.setProperty('--ink-muted', theme.inkMuted);
  root.style.setProperty('--line', theme.line);
  root.style.setProperty('--surface', theme.surface);
  root.style.setProperty('--edge-shape', radiusValue(theme.radius));
  root.style.setProperty('--border-width', borderValue(theme.border));
  root.style.setProperty('--font-body', fontStack(theme.font));
  root.style.setProperty('--font-display', theme.font === 'mono' ? fontStack('mono') : '"Noto Serif SC","Songti SC",serif');
  root.setAttribute('data-world-texture', theme.texture);
  root.setAttribute('data-world-wallpaper', theme.wallpaper);
  root.setAttribute('data-world-shell', theme.shell);
  root.setAttribute('data-world-fill', theme.fill);
  return theme;
}
