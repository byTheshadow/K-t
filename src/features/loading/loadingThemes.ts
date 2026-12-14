/** 加载页皮肤 id。新皮肤只在此加一项，并在 LoadingScreen 挂上组件。 */
export const loadingThemeCatalog = {
  'quantum-001': { label: 'No-001 · 量子回响', latin: 'Quantum echo' },
  'awakening-002': { label: 'No-002 · 唤醒', latin: 'Awakening' },
  'love-003': { label: 'No-003 · 爱 · 回路', latin: 'LOVE.SYS' },
} as const;

export type LoadingThemeId = keyof typeof loadingThemeCatalog;
export const DEFAULT_LOADING_THEME: LoadingThemeId = 'quantum-001';
export const LOADING_THEME_KEY = 'appearance.loadingTheme';
const CACHE_KEY = 'kt.loadingTheme';

export function normalizeLoadingThemeId(value: unknown): LoadingThemeId {
  return typeof value === 'string' && value in loadingThemeCatalog ? (value as LoadingThemeId) : DEFAULT_LOADING_THEME;
}

export function readLoadingThemeCache(): LoadingThemeId {
  try {
    return normalizeLoadingThemeId(window.localStorage.getItem(CACHE_KEY));
  } catch {
    return DEFAULT_LOADING_THEME;
  }
}

export function writeLoadingThemeCache(id: LoadingThemeId) {
  try {
    window.localStorage.setItem(CACHE_KEY, id);
  } catch {
    /* quota / private mode */
  }
}
