import { db, type CharacterRecord, type WorldIdentity, type WorldRecord } from '../../data/db';
import { storageError } from '../../data/dataMaintenance';
import { readTheme } from '../../data/settingsRepository';
import { mediaRecordFromPrepared } from '../../services/media/imageStorage';
import { worldThemeFromGlobal } from '../../services/theme/theme';
import type { Draft } from './worldDraft';
import type { CharacterDraft } from './worldCreationContent';
import { sealTimeEngine } from './timeEngine';

function profileOf(character: CharacterDraft) {
  return [character.appearance, character.background, character.notes].map((part) => part.trim()).filter(Boolean).join('\n');
}

export async function persistCreatedWorld(draft: Draft): Promise<WorldRecord> {
  const now = Date.now();
  const theme = worldThemeFromGlobal(await readTheme());
  const seeds =
    draft.mode === 'world-to-characters'
      ? draft.selected
          .map((id) => draft.candidates.find((item) => item.id === id))
          .filter((item): item is CharacterDraft => Boolean(item))
      : draft.seeds.filter((item) => item.name.trim());

  const worldId = crypto.randomUUID();
  const identity: WorldIdentity | undefined =
    draft.identity.mode === 'later' && !draft.identity.name.trim()
      ? undefined
      : {
          id: crypto.randomUUID(),
          worldId,
          name: draft.identity.name.trim() || (draft.identity.mode === 'later' ? '' : '你'),
          profile: [draft.identity.mode, draft.identity.note.trim(), draft.identity.knows.join('、')].filter(Boolean).join('\n'),
          updatedAt: now,
        };

  const world: WorldRecord = {
    id: worldId,
    name: draft.worldName.trim() || seeds[0]?.name.trim() || '未命名世界',
    description: draft.text.bg.trim().slice(0, 280),
    createdAt: now,
    updatedAt: now,
    themeId: 'default-deconstructed',
    theme,
    timeEngine: sealTimeEngine(draft.calendar, now),
    loreEntries: draft.lore
      .filter((entry) => entry.content.trim())
      .map((entry) => ({ id: entry.id, keys: entry.keys, content: entry.content, ai: entry.ai })),
    places: draft.lists.place.map((item) => item.text).filter((text) => text.trim()),
  };

  try {
    await db.transaction('rw', db.worlds, db.identities, db.characters, db.media, async () => {
      await db.worlds.put(world);
      if (identity) await db.identities.put(identity);
      const characters: CharacterRecord[] = [];
      for (const item of seeds) {
        let avatarMediaId: string | undefined;
        if (item.portraitPrepared) {
          const record = mediaRecordFromPrepared(worldId, item.portraitPrepared);
          await db.media.add(record);
          avatarMediaId = record.id;
        }
        characters.push({
          id: crypto.randomUUID(),
          worldId,
          name: item.name.trim() || '未命名',
          profile: profileOf(item),
          avatarMediaId,
          createdAt: now,
          updatedAt: now,
        });
      }
      if (characters.length) await db.characters.bulkPut(characters);
    });
  } catch (error) {
    throw storageError(error);
  }
  return world;
}
