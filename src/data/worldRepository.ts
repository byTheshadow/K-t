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
