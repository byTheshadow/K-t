import { db, type LocalSetting } from './db';
import { defaultTheme, type AppTheme } from '../services/theme/theme';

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
