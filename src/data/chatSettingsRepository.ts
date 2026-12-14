import { db, type ChatRoomSetting, type TypingSkinId } from './db';

const DEFAULTS: Pick<ChatRoomSetting, 'typingSkinId' | 'typingText' | 'allowProactive' | 'bubbleCss'> = {
  typingSkinId: 'dots',
  typingText: '',
  allowProactive: false,
  bubbleCss: '',
};

export function chatSettingId(worldId: string, characterId: string) {
  return `${worldId}:${characterId}`;
}

export async function getChatSettings(worldId: string, characterId: string): Promise<ChatRoomSetting> {
  const id = chatSettingId(worldId, characterId);
  const existing = await db.chatSettings.get(id);
  if (existing) return existing;
  return {
    id,
    worldId,
    characterId,
    ...DEFAULTS,
    updatedAt: 0,
  };
}

export async function saveChatSettings(
  worldId: string,
  characterId: string,
  patch: Partial<Pick<ChatRoomSetting, 'typingSkinId' | 'typingText' | 'allowProactive' | 'bubbleCss'>>,
): Promise<ChatRoomSetting> {
  const current = await getChatSettings(worldId, characterId);
  const next: ChatRoomSetting = {
    ...current,
    typingSkinId: patch.typingSkinId ?? current.typingSkinId,
    typingText: patch.typingText !== undefined ? patch.typingText : current.typingText,
    allowProactive: patch.allowProactive ?? current.allowProactive,
    bubbleCss: patch.bubbleCss !== undefined ? patch.bubbleCss : current.bubbleCss,
    updatedAt: Date.now(),
  };
  await db.chatSettings.put(next);
  return next;
}

export const TYPING_SKINS: Array<{ id: TypingSkinId; label: string }> = [
  { id: 'dots', label: '三点' },
  { id: 'wave', label: '波形' },
  { id: 'ink', label: '墨点' },
  { id: 'typewriter', label: '打字机' },
  { id: 'pulse', label: '心跳' },
];
