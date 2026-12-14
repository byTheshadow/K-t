import { db, type ChatRoomSetting, type TypingSkinId } from './db';
import { deleteMedia } from '../services/media/imageStorage';

const DEFAULTS: Pick<ChatRoomSetting, 'typingSkinId' | 'typingText' | 'placeholder'> = {
  typingSkinId: 'dots',
  typingText: '',
  placeholder: '',
};

export function chatSettingId(sessionId: string) {
  return sessionId;
}

export async function getChatSettings(worldId: string, characterId: string, sessionId: string): Promise<ChatRoomSetting> {
  const id = chatSettingId(sessionId);
  const existing = await db.chatSettings.get(id);
  if (existing) {
    return {
      ...existing,
      sessionId: existing.sessionId || sessionId,
      placeholder: existing.placeholder ?? '',
    };
  }
  const legacy = await db.chatSettings.get(`${worldId}:${characterId}`);
  if (legacy) {
    const migrated: ChatRoomSetting = {
      ...legacy,
      id,
      sessionId,
      placeholder: legacy.placeholder ?? '',
      updatedAt: Date.now(),
    };
    await db.chatSettings.put(migrated);
    return migrated;
  }
  return {
    id,
    worldId,
    characterId,
    sessionId,
    ...DEFAULTS,
    updatedAt: 0,
  };
}

export async function saveChatSettings(
  worldId: string,
  characterId: string,
  sessionId: string,
  patch: Partial<
    Pick<ChatRoomSetting, 'typingSkinId' | 'typingText' | 'placeholder' | 'backgroundMediaId' | 'backgroundMode' | 'backgroundVeil'>
  >,
): Promise<ChatRoomSetting> {
  const current = await getChatSettings(worldId, characterId, sessionId);
  const previousBg = current.backgroundMediaId;
  const next: ChatRoomSetting = {
    ...current,
    typingSkinId: patch.typingSkinId ?? current.typingSkinId,
    typingText: patch.typingText !== undefined ? patch.typingText : current.typingText,
    placeholder: patch.placeholder !== undefined ? patch.placeholder : current.placeholder,
    backgroundMediaId: patch.backgroundMediaId !== undefined ? patch.backgroundMediaId : current.backgroundMediaId,
    backgroundMode: patch.backgroundMode ?? current.backgroundMode,
    backgroundVeil: patch.backgroundVeil !== undefined ? patch.backgroundVeil : current.backgroundVeil,
    updatedAt: Date.now(),
  };
  if (patch.backgroundMediaId === '') delete next.backgroundMediaId;
  await db.chatSettings.put(next);
  if (previousBg && previousBg !== next.backgroundMediaId) {
    await deleteMedia(worldId, previousBg);
  }
  return next;
}

export type TypingSkinOption = { id: TypingSkinId; label: string };

export const TYPING_SKINS: TypingSkinOption[] = [
  { id: 'scramble', label: '乱码解码' },
  { id: 'reveal', label: '逐字浮现' },
  { id: 'dots', label: '方块跳格' },
];

const extraSkins: TypingSkinOption[] = [];

export function registerTypingSkin(skin: TypingSkinOption) {
  if (TYPING_SKINS.some((item) => item.id === skin.id) || extraSkins.some((item) => item.id === skin.id)) return;
  extraSkins.push(skin);
}

export function listTypingSkins() {
  return [...TYPING_SKINS, ...extraSkins];
}
