import { db, type LocalSetting } from './db';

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
