import { db, type WorldRecord } from './db';

export async function listWorlds() {
  return db.worlds.orderBy('updatedAt').reverse().toArray();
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
