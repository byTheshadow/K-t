import Dexie, { type EntityTable } from 'dexie';

export type ConversationType = 'online' | 'offline' | 'rp';
export type WorldCalendar = {
  eraName: string;
  months: Array<{ id: string; name: string; dayCount: number }>;
  weekdays: string[];
  specialDays: Array<{ id: string; name: string; afterMonthId?: string }>;
  leapRule?: { everyYears: number; extraDays: number; afterMonthId?: string };
  anchor: { realUnixMs: number; worldTick: string };
  rate: { worldTicks: number; realMilliseconds: number };
};
export type WorldRecord = { id: string; name: string; description: string; createdAt: number; updatedAt: number; themeId: string; calendar?: WorldCalendar };
export type WorldIdentity = { id: string; worldId: string; name: string; profile: string; updatedAt: number };
export type CharacterRecord = { id: string; worldId: string; name: string; profile: string; avatarMediaId?: string; createdAt: number; updatedAt: number };
export type SessionRecord = { id: string; worldId: string; characterId: string; conversationType: ConversationType; title: string; createdAt: number; updatedAt: number };
export type MessageRecord = { id: string; worldId: string; characterId: string; sessionId: string; conversationType: ConversationType; sender: 'user' | 'character'; kind: 'text' | 'image' | 'card'; text?: string; mediaIds?: string[]; createdAt: number; status: 'sent' | 'failed' | 'pending' };
export type PrivateEntry = { id: string; worldId: string; characterId: string; content: string; keywords: string[]; sourceSessionId?: string; sourceConversationType?: ConversationType; createdAt: number; updatedAt: number };
export type MediaRecord = { id: string; worldId: string; blob: Blob; mimeType: string; byteSize: number; width: number; height: number; thumbnailBlob?: Blob; createdAt: number };
export type LocalSetting = { key: string; value: unknown; updatedAt: number };

class KtDatabase extends Dexie {
  worlds!: EntityTable<WorldRecord, 'id'>;
  identities!: EntityTable<WorldIdentity, 'id'>;
  characters!: EntityTable<CharacterRecord, 'id'>;
  sessions!: EntityTable<SessionRecord, 'id'>;
  messages!: EntityTable<MessageRecord, 'id'>;
  memories!: EntityTable<PrivateEntry, 'id'>;
  worldBook!: EntityTable<PrivateEntry, 'id'>;
  knowledge!: EntityTable<PrivateEntry, 'id'>;
  media!: EntityTable<MediaRecord, 'id'>;
  settings!: EntityTable<LocalSetting, 'key'>;

  constructor() {
    super('kt-worlds');
    this.version(1).stores({ worlds: 'id, name, createdAt, updatedAt', media: 'id, worldId, createdAt', settings: 'key, updatedAt' });
    this.version(2).stores({
      worlds: 'id, name, createdAt, updatedAt',
      identities: 'id, worldId',
      characters: 'id, worldId, updatedAt',
      sessions: 'id, worldId, characterId, [worldId+characterId+conversationType], updatedAt',
      messages: 'id, worldId, characterId, sessionId, [worldId+characterId+conversationType+sessionId+createdAt], createdAt',
      memories: 'id, worldId, characterId, [worldId+characterId], updatedAt',
      worldBook: 'id, worldId, characterId, [worldId+characterId], updatedAt',
      knowledge: 'id, worldId, characterId, [worldId+characterId], updatedAt',
      media: 'id, worldId, createdAt',
      settings: 'key, updatedAt',
    });
  }
}

export const db = new KtDatabase();

