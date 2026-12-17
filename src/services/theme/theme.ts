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
export type StarAccentToken = 'blue' | 'violet' | 'ice';

export const STAR_ACCENTS: Record<StarAccentToken, { c: string; ink: string; k: number; rgb: [number, number, number] }> = {
  blue: { c: '#3b5bff', ink: '#f4f7ff', k: 1, rgb: [132, 158, 255] },
  violet: { c: '#b7a4ff', ink: '#0a0720', k: 0.85, rgb: [205, 190, 255] },
  ice: { c: '#d8fbff', ink: '#050509', k: 0.5, rgb: [216, 251, 255] },
};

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
  starAccent: StarAccentToken;
  starDensity: number;
  starFog: number;
  starGrain: number;
  starMeteor: boolean;
  voidGlyphs: string;
  pinPaper: string;
  pinSurface: string;
  pinAccent: string;
  pinInk: string;
  pinInkMuted: string;
  pinLine: string;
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
const STAR_KEYS: StarAccentToken[] = ['blue', 'violet', 'ice'];

function unit(value: unknown, fallback: number) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function glyphs(value: unknown, fallback: string) {
  const text = String(value ?? '').replace(/\s/g, '');
  return text ? [...text].slice(0, 2).join('') : fallback;
}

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

const STARFIELD_PAPER = '#050509';

export function worldThemeFromGlobal(value: Partial<AppTheme>): WorldTheme {
  const theme = normalizeTheme(value);
  const surface = mixHex(theme.paper, '#ffffff', 78);
  const inkMuted = mixHex(theme.ink, theme.paper, 48);
  const line = mixHex(theme.ink, theme.paper, 18);
  return {
    paper: theme.paper,
    accent: theme.accent,
    ink: theme.ink,
    surface,
    inkMuted,
    line,
    radius: 'none',
    border: 'ink',
    texture: 'grain',
    font: 'product',
    wallpaper: 'void',
    shell: 'pin',
    fill: 'empty',
    starAccent: 'blue',
    starDensity: 60,
    starFog: 55,
    starGrain: 50,
    starMeteor: true,
    voidGlyphs: '虚空',
    pinPaper: theme.paper,
    pinSurface: surface,
    pinAccent: theme.accent,
    pinInk: theme.ink,
    pinInkMuted: inkMuted,
    pinLine: line,
  };
}

export function normalizeWorldTheme(value: Partial<WorldTheme> | Partial<AppTheme> | undefined): WorldTheme {
  const base = worldThemeFromGlobal(value ?? {});
  const next = (value ?? {}) as Partial<WorldTheme>;
  const shell = SHELLS.includes(next.shell as DeskShellToken) ? (next.shell as DeskShellToken) : base.shell;
  const paper = hex(next.paper, base.paper);
  const accent = hex(next.accent, base.accent);
  const ink = hex(next.ink, base.ink);
  const surface = hex(next.surface, base.surface);
  const inkMuted = hex(next.inkMuted, base.inkMuted);
  const line = hex(next.line, base.line);
  const liveIsNight = paper.toLowerCase() === STARFIELD_PAPER;
  const pinSource = !next.pinPaper && liveIsNight ? worldThemeFromGlobal({}) : { paper, surface, accent, ink, inkMuted, line };
  return {
    ...base,
    paper,
    accent,
    ink,
    surface,
    inkMuted,
    line,
    radius: RADII.includes(next.radius as RadiusToken) ? (next.radius as RadiusToken) : base.radius,
    border: BORDERS.includes(next.border as BorderToken) ? (next.border as BorderToken) : base.border,
    texture: TEXTURES.includes(next.texture as TextureToken) ? (next.texture as TextureToken) : base.texture,
    font: FONTS.includes(next.font as FontToken) ? (next.font as FontToken) : base.font,
    wallpaper: WALLS.includes(next.wallpaper as WallpaperToken) ? (next.wallpaper as WallpaperToken) : base.wallpaper,
    shell,
    fill: FILLS.includes(next.fill as DeskFillToken) ? (next.fill as DeskFillToken) : base.fill,
    starAccent: STAR_KEYS.includes(next.starAccent as StarAccentToken) ? (next.starAccent as StarAccentToken) : base.starAccent,
    starDensity: unit(next.starDensity, base.starDensity),
    starFog: unit(next.starFog, base.starFog),
    starGrain: unit(next.starGrain, base.starGrain),
    starMeteor: next.starMeteor === undefined ? base.starMeteor : Boolean(next.starMeteor),
    voidGlyphs: glyphs(next.voidGlyphs, base.voidGlyphs),
    pinPaper: hex(next.pinPaper, pinSource.paper),
    pinSurface: hex(next.pinSurface, pinSource.surface),
    pinAccent: hex(next.pinAccent, pinSource.accent),
    pinInk: hex(next.pinInk, pinSource.ink),
    pinInkMuted: hex(next.pinInkMuted, pinSource.inkMuted),
    pinLine: hex(next.pinLine, pinSource.line),
  };
}

export function snapshotPinPalette(theme: WorldTheme): WorldTheme {
  return {
    ...theme,
    pinPaper: theme.paper,
    pinSurface: theme.surface,
    pinAccent: theme.accent,
    pinInk: theme.ink,
    pinInkMuted: theme.inkMuted,
    pinLine: theme.line,
  };
}

export function withStarfieldPaper(theme: WorldTheme): WorldTheme {
  const star = STAR_ACCENTS[theme.starAccent];
  return normalizeWorldTheme({
    ...theme,
    paper: STARFIELD_PAPER,
    ink: '#d8fbff',
    accent: star.c,
    surface: '#0a0a12',
    inkMuted: '#9aa8b0',
    line: '#3a4a55',
  });
}

export function withPinPaper(theme: WorldTheme): WorldTheme {
  return normalizeWorldTheme({
    ...theme,
    paper: theme.pinPaper,
    surface: theme.pinSurface,
    accent: theme.pinAccent,
    ink: theme.pinInk,
    inkMuted: theme.pinInkMuted,
    line: theme.pinLine,
  });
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
  const next = normalizeWorldTheme({
    ...theme,
    paper,
    ink,
    surface: mixHex(paper, ink, 92),
    inkMuted: mixHex(ink, paper, 48),
    line: mixHex(ink, paper, 18),
  });
  return snapshotPinPalette(next);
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
  root.style.setProperty('--font-display', theme.font === 'mono' ? fontStack('mono') : '"Noto Serif SC","Songti SC",serif');
  root.style.setProperty('--font-body', fontStack(theme.font));
  root.setAttribute('data-world-texture', theme.texture);
  root.setAttribute('data-world-wallpaper', theme.wallpaper);
  root.setAttribute('data-world-shell', theme.shell);
  root.setAttribute('data-world-fill', theme.fill);
  const star = STAR_ACCENTS[theme.starAccent];
  root.style.setProperty('--star-acc', star.c);
  root.style.setProperty('--star-acc-ink', star.ink);
  root.style.setProperty('--star-fogk', String(star.k));
  root.style.setProperty('--star-fog', (theme.starFog / 100).toFixed(3));
  root.style.setProperty('--star-grain', ((theme.starGrain / 100) * 0.6).toFixed(3));
  return theme;
}
