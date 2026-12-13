import { db, type LocalSetting } from './db';
import { defaultTheme, type AppTheme } from '../services/theme/theme';
import {
  DEFAULT_LOADING_THEME,
  LOADING_THEME_KEY,
  normalizeLoadingThemeId,
  readLoadingThemeCache,
  writeLoadingThemeCache,
  type LoadingThemeId,
} from '../features/loading/loadingThemes';

export type AiEndpointSetting = {
  provider: string;
  baseUrl: string;
  apiKey: string;
  modelId: string;
  models: string[];
};

export const defaultAiEndpoint: AiEndpointSetting = {
  provider: 'OpenAI-compatible',
  baseUrl: '',
  apiKey: '',
  modelId: '',
  models: [],
};

export async function readSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.settings.get(key);
  return row ? (row.value as T) : fallback;
}

export async function writeSetting<T>(key: string, value: T): Promise<void> {
  const row: LocalSetting = { key, value, updatedAt: Date.now() };
  await db.settings.put(row);
}

export async function readAiEndpoint(key: string): Promise<AiEndpointSetting> {
  return readSetting<AiEndpointSetting>(key, defaultAiEndpoint);
}

export async function writeAiEndpoint(key: string, value: AiEndpointSetting): Promise<void> {
  await writeSetting(key, value);
}

export async function readTheme(): Promise<AppTheme> {
  return readSetting<AppTheme>('appearance.theme', defaultTheme);
}

export async function writeTheme(value: AppTheme): Promise<void> {
  await writeSetting('appearance.theme', value);
}

export async function readLoadingTheme(): Promise<LoadingThemeId> {
  const stored = await readSetting<unknown>(LOADING_THEME_KEY, readLoadingThemeCache());
  const id = normalizeLoadingThemeId(stored);
  writeLoadingThemeCache(id);
  return id;
}

export async function writeLoadingTheme(value: LoadingThemeId): Promise<void> {
  const id = normalizeLoadingThemeId(value);
  writeLoadingThemeCache(id);
  await writeSetting(LOADING_THEME_KEY, id);
}

export { DEFAULT_LOADING_THEME, type LoadingThemeId };
