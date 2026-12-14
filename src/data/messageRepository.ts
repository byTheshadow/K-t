import { db, type MessagePayload, type MessageReadState, type MessageRecord, type SessionRecord } from './db';
import { purgeMediaIds } from '../services/media/imageStorage';
import { assertScope, type ContextScope } from './scopedRepository';

function id() {
  return crypto.randomUUID();
}

export async function createOnlineSession(worldId: string, characterId: string, title: string): Promise<SessionRecord> {
  const now = Date.now();
  const session: SessionRecord = {
    id: id(),
    worldId,
    characterId,
    conversationType: 'online',
    title: title.trim() || '线上',
    createdAt: now,
    updatedAt: now,
  };
  await db.sessions.add(session);
  return session;
}

export async function listOnlineSessions(worldId: string) {
  const rows = await db.sessions.where('worldId').equals(worldId).filter((row) => row.conversationType === 'online').toArray();
  return rows.sort((a, b) => b.updatedAt - a.updatedAt);
}

async function collectSessionMediaIds(scope: ContextScope, includeBackground: boolean) {
  const ids: string[] = [];
  const messages = await db.messages
    .where('[worldId+characterId+conversationType+sessionId+createdAt]')
    .between(
      [scope.worldId, scope.characterId, scope.conversationType, scope.sessionId, 0],
      [scope.worldId, scope.characterId, scope.conversationType, scope.sessionId, Number.MAX_SAFE_INTEGER],
    )
    .toArray();
  for (const row of messages) {
    if (row.mediaIds?.length) ids.push(...row.mediaIds);
  }
  if (includeBackground) {
    const settings = await db.chatSettings.get(scope.sessionId);
    if (settings?.backgroundMediaId) ids.push(settings.backgroundMediaId);
  }
  return ids;
}

async function deleteSessionMemories(scope: ContextScope) {
  for (const table of [db.memories, db.worldBook, db.knowledge] as const) {
    const rows = await table.where('[worldId+characterId]').equals([scope.worldId, scope.characterId]).toArray();
    const ids = rows.filter((row) => row.sourceSessionId === scope.sessionId).map((row) => row.id);
    if (ids.length) await table.bulkDelete(ids);
  }
}

export async function clearOnlineSession(scope: ContextScope) {
  await assertScope(scope);
  const mediaIds = await collectSessionMediaIds(scope, false);
  await db.transaction('rw', db.messages, db.memories, db.worldBook, db.knowledge, async () => {
    await db.messages
      .where('[worldId+characterId+conversationType+sessionId+createdAt]')
      .between(
        [scope.worldId, scope.characterId, scope.conversationType, scope.sessionId, 0],
        [scope.worldId, scope.characterId, scope.conversationType, scope.sessionId, Number.MAX_SAFE_INTEGER],
      )
      .delete();
    await deleteSessionMemories(scope);
  });
  if (mediaIds.length) await purgeMediaIds(scope.worldId, mediaIds);
}

export async function deleteOnlineSession(scope: ContextScope) {
  await assertScope(scope);
  const mediaIds = await collectSessionMediaIds(scope, true);
  await db.transaction('rw', [db.messages, db.sessions, db.chatSettings, db.memories, db.worldBook, db.knowledge], async () => {
    await db.messages
      .where('[worldId+characterId+conversationType+sessionId+createdAt]')
      .between(
        [scope.worldId, scope.characterId, scope.conversationType, scope.sessionId, 0],
        [scope.worldId, scope.characterId, scope.conversationType, scope.sessionId, Number.MAX_SAFE_INTEGER],
      )
      .delete();
    await deleteSessionMemories(scope);
    await db.chatSettings.delete(scope.sessionId);
    await db.sessions.delete(scope.sessionId);
  });
  if (mediaIds.length) await purgeMediaIds(scope.worldId, mediaIds);
}

export async function lastMessageForSession(scope: ContextScope): Promise<MessageRecord | undefined> {
  await assertScope(scope);
  const rows = await db.messages
    .where('[worldId+characterId+conversationType+sessionId+createdAt]')
    .between(
      [scope.worldId, scope.characterId, scope.conversationType, scope.sessionId, 0],
      [scope.worldId, scope.characterId, scope.conversationType, scope.sessionId, Number.MAX_SAFE_INTEGER],
    )
    .reverse()
    .limit(1)
    .toArray();
  return rows[0];
}

export async function messagesBefore(scope: ContextScope, before: number, limit = 40): Promise<MessageRecord[]> {
  await assertScope(scope);
  const safeLimit = Math.min(Math.max(Math.floor(limit), 1), 50);
  const rows = await db.messages
    .where('[worldId+characterId+conversationType+sessionId+createdAt]')
    .between(
      [scope.worldId, scope.characterId, scope.conversationType, scope.sessionId, 0],
      [scope.worldId, scope.characterId, scope.conversationType, scope.sessionId, before],
    )
    .reverse()
    .limit(safeLimit)
    .toArray();
  return rows.reverse();
}

type AddMessageInput = Pick<MessageRecord, 'sender' | 'kind' | 'status'> &
  Partial<Pick<MessageRecord, 'text' | 'mediaIds' | 'quotedMessageId' | 'payload' | 'readState'>>;

export async function addMessage(scope: ContextScope, input: AddMessageInput): Promise<MessageRecord> {
  await assertScope(scope);
  const now = Date.now();
  const row: MessageRecord = {
    id: id(),
    worldId: scope.worldId,
    characterId: scope.characterId,
    sessionId: scope.sessionId,
    conversationType: scope.conversationType,
    sender: input.sender,
    kind: input.kind,
    text: input.text,
    mediaIds: input.mediaIds,
    quotedMessageId: input.quotedMessageId,
    payload: input.payload,
    createdAt: now,
    status: input.status,
    readState: input.readState ?? (input.sender === 'user' ? 'sent' : 'read'),
  };
  await db.transaction('rw', db.messages, db.sessions, async () => {
    await db.messages.add(row);
    await db.sessions.update(scope.sessionId, { updatedAt: now });
  });
  return row;
}

export async function setMessageStatus(id: string, status: MessageRecord['status'], readState?: MessageReadState) {
  const patch: Partial<MessageRecord> = { status };
  if (readState) patch.readState = readState;
  await db.messages.update(id, patch);
}

export async function patchMessagePayload(id: string, payload: MessagePayload) {
  const row = await db.messages.get(id);
  if (!row) return;
  await db.messages.update(id, { payload: { ...row.payload, ...payload } });
}

export async function markSessionRead(scope: ContextScope) {
  await assertScope(scope);
  await db.messages
    .where('[worldId+characterId+conversationType+sessionId+createdAt]')
    .between(
      [scope.worldId, scope.characterId, scope.conversationType, scope.sessionId, 0],
      [scope.worldId, scope.characterId, scope.conversationType, scope.sessionId, Number.MAX_SAFE_INTEGER],
    )
    .modify((row) => {
      if (row.sender === 'character' && row.status !== 'pending') row.readState = 'read';
    });
}

export async function dueScheduled(scope: ContextScope, now = Date.now()): Promise<MessageRecord[]> {
  await assertScope(scope);
  const rows = await db.messages
    .where('[worldId+characterId+conversationType+sessionId+createdAt]')
    .between(
      [scope.worldId, scope.characterId, scope.conversationType, scope.sessionId, 0],
      [scope.worldId, scope.characterId, scope.conversationType, scope.sessionId, now],
    )
    .filter((row) => row.status === 'pending' && (row.payload?.deliverAt ?? 0) <= now)
    .toArray();
  return rows;
}

export async function releaseScheduled(id: string) {
  const row = await db.messages.get(id);
  if (!row) return;
  await db.messages.update(id, {
    status: 'sent',
    createdAt: Date.now(),
    payload: { ...row.payload, status: 'sent' },
  });
}

export async function deleteMessage(scope: ContextScope, messageId: string) {
  await assertScope(scope);
  const row = await db.messages.get(messageId);
  if (!row || row.sessionId !== scope.sessionId || row.worldId !== scope.worldId) return;
  if (row.mediaIds?.length) await purgeMediaIds(scope.worldId, row.mediaIds);
  await db.messages.delete(messageId);
}
