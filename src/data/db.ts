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
export type WorldThemeTokens = {
  paper: string;
  surface?: string;
  accent: string;
  ink: string;
  inkMuted?: string;
  line?: string;
  radius?: 'none' | 'soft' | 'round';
  border?: 'hair' | 'ink' | 'heavy';
  texture?: 'plain' | 'grain' | 'grid' | 'wash';
  font?: 'product' | 'serif' | 'mono';
  wallpaper?: 'void' | 'lattice' | 'tide' | 'constellation';
  shell?: 'pin' | 'starfield';
  fill?: 'empty' | 'furnished';
  starAccent?: 'blue' | 'violet' | 'ice';
  starDensity?: number;
  starFog?: number;
  starGrain?: number;
  starMeteor?: boolean;
  voidGlyphs?: string;
  pinPaper?: string;
  pinSurface?: string;
  pinAccent?: string;
  pinInk?: string;
  pinInkMuted?: string;
  pinLine?: string;
};

export type WorldRecord = {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  updatedAt: number;
  themeId: string;
  calendar?: WorldCalendar;
  theme?: WorldThemeTokens;
  timeEngine?: unknown;
  loreEntries?: Array<{ id: string; keys: string[]; content: string; ai?: boolean }>;
  places?: string[];
  rules?: string;
  eraNotes?: string[];
  mood?: string[];
};

export type CalendarAuthorKind = 'user' | 'character';
export type CalendarRecur = 'none' | 'day' | 'week' | 'month' | 'year';
export type CalendarEventRecord = {
  id: string;
  worldId: string;
  authorKind: CalendarAuthorKind;
  characterId?: string;
  relatedCharacterIds: string[];
  title: string;
  notes: string;
  allDay: boolean;
  startTick: number;
  endTick: number;
  recur: CalendarRecur;
  untilTick: number | null;
  seriesId: string;
  skipTicks: number[];
  occurred: boolean;
  createdAt: number;
  updatedAt: number;
};

/** 已发生事件存档。只读；重复系列只落一条；角色不能写入。 */
export type LightconeRecord = {
  id: string;
  worldId: string;
  seriesId: string;
  sourceEventId: string;
  title: string;
  notes: string;
  allDay: boolean;
  startTick: number;
  endTick: number;
  authorKind: CalendarAuthorKind;
  characterId?: string;
  relatedCharacterIds: string[];
  fallenAtTick: number;
  createdAt: number;
};

export type AppInstallRecord = {
  id: string;
  worldId: string;
  appId: string;
  enabled: boolean;
  displayName: string;
  x: number;
  y: number;
  createdAt: number;
  updatedAt: number;
};
export type WorldIdentity = {
  id: string;
  worldId: string;
  name: string;
  profile: string;
  notes?: string;
  avatarMediaId?: string;
  updatedAt: number;
};
export type CharacterKind = 'character' | 'npc';
export type CharacterRelation = { to: string; label: string };
export type CharacterRecord = {
  id: string;
  worldId: string;
  name: string;
  profile: string;
  kind?: CharacterKind;
  appearance?: string;
  background?: string;
  notes?: string;
  relations?: CharacterRelation[];
  avatarMediaId?: string;
  /** 角色对这个世界里的用户的活理解，自己会改。 */
  userInsight?: string;
  createdAt: number;
  updatedAt: number;
};
export type SessionRecord = { id: string; worldId: string; characterId: string; conversationType: ConversationType; title: string; createdAt: number; updatedAt: number };
export type MessageKindId =
  | 'text'
  | 'sticker'
  | 'voice_text'
  | 'image_text'
  | 'voice'
  | 'image'
  | 'image_gen'
  | 'card'
  | 'system';
export type MessageReadState = 'sent' | 'delivered' | 'read';
export type MessageCardId = 'transfer' | 'gift' | 'food' | 'location' | 'appointment' | 'poke';
export type MessagePayload = {
  card?: MessageCardId;
  amount?: string;
  note?: string;
  title?: string;
  merchant?: string;
  eta?: string;
  status?: 'pending' | 'accepted' | 'declined' | 'received' | 'returned' | 'scheduled' | 'sent' | 'cancelled';
  durationMs?: number;
  transcript?: string;
  description?: string;
  stickerId?: string;
  stickerMediaId?: string;
  deliverAt?: number;
  quotedText?: string;
  genPrompt?: string;
  failReason?: string;
};
export type MessageRecord = {
  id: string;
  worldId: string;
  characterId: string;
  sessionId: string;
  conversationType: ConversationType;
  sender: 'user' | 'character';
  kind: MessageKindId;
  text?: string;
  mediaIds?: string[];
  quotedMessageId?: string;
  payload?: MessagePayload;
  createdAt: number;
  status: 'sent' | 'failed' | 'pending';
  readState?: MessageReadState;
};
export type TypingSkinId = string;
export type ChatRoomSetting = {
  id: string;
  worldId: string;
  characterId: string;
  sessionId: string;
  typingSkinId: TypingSkinId;
  typingText: string;
  placeholder: string;
  backgroundMediaId?: string;
  backgroundMode?: 'dot' | 'gray' | 'raw';
  backgroundVeil?: number;
  allowProactive?: boolean;
  bubbleCss?: string;
  updatedAt: number;
};
export type StickerRecord = {
  id: string;
  worldId: string;
  name: string;
  mediaId: string;
  createdAt: number;
};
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
  appInstalls!: EntityTable<AppInstallRecord, 'id'>;
  chatSettings!: EntityTable<ChatRoomSetting, 'id'>;
  stickers!: EntityTable<StickerRecord, 'id'>;
  calendarEvents!: EntityTable<CalendarEventRecord, 'id'>;
  lightconeEvents!: EntityTable<LightconeRecord, 'id'>;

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
    this.version(3).stores({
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
      appInstalls: 'id, worldId, appId, [worldId+appId], updatedAt',
    });
    this.version(4).stores({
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
      appInstalls: 'id, worldId, appId, [worldId+appId], updatedAt',
      chatSettings: 'id, worldId, characterId, [worldId+characterId], updatedAt',
    });
    this.version(5).stores({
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
      appInstalls: 'id, worldId, appId, [worldId+appId], updatedAt',
      chatSettings: 'id, worldId, sessionId, characterId, [worldId+sessionId], updatedAt',
      stickers: 'id, worldId, createdAt',
    });
    this.version(6).stores({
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
      appInstalls: 'id, worldId, appId, [worldId+appId], updatedAt',
      chatSettings: 'id, worldId, sessionId, characterId, [worldId+sessionId], updatedAt',
      stickers: 'id, worldId, createdAt',
      calendarEvents: 'id, worldId, startTick, seriesId, [worldId+startTick]',
    });
    this.version(7).stores({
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
      appInstalls: 'id, worldId, appId, [worldId+appId], updatedAt',
      chatSettings: 'id, worldId, sessionId, characterId, [worldId+sessionId], updatedAt',
      stickers: 'id, worldId, createdAt',
      calendarEvents: 'id, worldId, startTick, seriesId, [worldId+startTick]',
      lightconeEvents: 'id, worldId, seriesId, startTick, [worldId+seriesId]',
    });
  }
}

export const db = new KtDatabase();

