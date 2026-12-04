import { db, type ConversationType, type MessageRecord, type PrivateEntry } from './db';

export type ContextScope = { worldId: string; characterId: string; conversationType: ConversationType; sessionId: string };

export async function assertScope(scope: ContextScope): Promise<void> {
  const [world, character, session] = await Promise.all([
    db.worlds.get(scope.worldId),
    db.characters.get(scope.characterId),
    db.sessions.get(scope.sessionId),
  ]);
  if (!world || !character || character.worldId !== scope.worldId || !session ||
      session.worldId !== scope.worldId || session.characterId !== scope.characterId ||
      session.conversationType !== scope.conversationType) {
    throw new Error('会话范围不匹配。');
  }
}

export async function recentMessages(scope: ContextScope, limit = 30): Promise<MessageRecord[]> {
  await assertScope(scope);
  const safeLimit = Math.min(Math.max(Math.floor(limit), 1), 50);
  const rows = await db.messages
    .where('[worldId+characterId+conversationType+sessionId+createdAt]')
    .between([scope.worldId, scope.characterId, scope.conversationType, scope.sessionId, 0],
      [scope.worldId, scope.characterId, scope.conversationType, scope.sessionId, Number.MAX_SAFE_INTEGER])
    .reverse().limit(safeLimit).toArray();
  return rows.reverse();
}

const MAX_CANDIDATES = 300;
const MAX_RESULTS = 8;

function scoreEntry(row: PrivateEntry, terms: string[], now: number): number {
  const content = row.content.toLocaleLowerCase();
  const keywords = row.keywords.map((word) => word.toLocaleLowerCase());
  let score = 0;
  for (const term of terms) {
    if (keywords.some((word) => word === term)) score += 5;
    else if (keywords.some((word) => word.includes(term))) score += 3;
    if (content.includes(term)) score += 1;
  }
  const ageDays = Math.max(0, (now - row.updatedAt) / 86_400_000);
  return score + Math.max(0, 0.5 - ageDays / 3650);
}

export async function privateMatches(
  table: 'memories' | 'worldBook' | 'knowledge',
  scope: ContextScope,
  query: string,
  limit = 4,
): Promise<PrivateEntry[]> {
  await assertScope(scope);
  const terms = [...new Set(query.toLocaleLowerCase().split(/\s+/).filter(Boolean))].slice(0, 12);
  const safeLimit = Math.min(Math.max(Math.floor(limit), 0), MAX_RESULTS);
  if (!terms.length || safeLimit === 0) return [];

  const rows = await db[table]
    .where('[worldId+characterId]').equals([scope.worldId, scope.characterId])
    .filter((row) => row.sourceConversationType !== 'rp' ||
      (scope.conversationType === 'rp' && row.sourceSessionId === scope.sessionId))
    .limit(MAX_CANDIDATES).toArray();

  const now = Date.now();
  return rows.map((row) => ({ row, score: scoreEntry(row, terms, now) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || b.row.updatedAt - a.row.updatedAt)
    .slice(0, safeLimit).map(({ row }) => row);
}
