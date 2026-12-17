import { db, type WorldIdentity, type WorldRecord } from './db';
import type { CharacterRecord } from './db';

export async function listWorlds() {
  return db.worlds.orderBy('updatedAt').reverse().toArray();
}

export async function getWorld(worldId: string) {
  return db.worlds.get(worldId);
}

export async function createWorld(input: Pick<WorldRecord, 'name' | 'description'>) {
  const now = Date.now();
  const world: WorldRecord = {
    ...input,
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
    themeId: 'default-deconstructed',
  };
  await db.worlds.add(world);
  return world;
}

export async function putWorld(world: WorldRecord) {
  await db.worlds.put({ ...world, updatedAt: Date.now() });
}

export async function listWorldCharacters(worldId: string) {
  return db.characters.where('worldId').equals(worldId).toArray();
}

export async function getWorldIdentity(worldId: string) {
  return db.identities.where('worldId').equals(worldId).first();
}

/** 每个世界始终只有一个 user。没有则建空卡；多条则并成一条。 */
export async function ensureWorldIdentity(worldId: string) {
  const rows = await db.identities.where('worldId').equals(worldId).toArray();
  if (rows.length === 1) return rows[0];
  if (rows.length > 1) {
    const keep = rows.sort((a, b) => b.updatedAt - a.updatedAt)[0];
    await db.transaction('rw', db.identities, async () => {
      for (const row of rows) {
        if (row.id !== keep.id) await db.identities.delete(row.id);
      }
    });
    return keep;
  }
  const next: WorldIdentity = {
    id: crypto.randomUUID(),
    worldId,
    name: '',
    profile: '',
    notes: '',
    updatedAt: Date.now(),
  };
  await db.identities.put(next);
  return next;
}

export async function putWorldIdentity(input: {
  worldId: string;
  name: string;
  profile: string;
  notes?: string;
  avatarMediaId?: string | null;
}) {
  const current = await ensureWorldIdentity(input.worldId);
  const next: WorldIdentity = {
    ...current,
    name: input.name.trim(),
    profile: input.profile.trim(),
    notes: (input.notes ?? current.notes ?? '').trim(),
    avatarMediaId: input.avatarMediaId === null ? undefined : input.avatarMediaId ?? current.avatarMediaId,
    updatedAt: Date.now(),
  };
  await db.identities.put(next);
  return next;
}

export async function commitWorldBundle(input: {
  world: WorldRecord;
  identity?: WorldIdentity;
  characters: CharacterRecord[];
}) {
  await db.transaction('rw', db.worlds, db.identities, db.characters, async () => {
    await db.worlds.put(input.world);
    if (input.identity) await db.identities.put(input.identity);
    if (input.characters.length) await db.characters.bulkPut(input.characters);
  });
  return input.world;
}
