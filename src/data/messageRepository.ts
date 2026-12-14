import { db, type MessagePayload, type MessageReadState, type MessageRecord, type SessionRecord } from './db';
import { purgeMediaIds } from '../services/media/imageStorage';
import { assertScope, type ContextScope } from './scopedRepository';

function id() {
  return crypto.randomUUID();
}

export async function ensureOnlineSession(worldId: string, characterId: string): Promise<SessionRecord> {
  const existing = await db.sessions
    .where('[worldId+characterId+conversationType]')
    .equals([worldId, characterId, 'online'])
    .sortBy('createdAt');
  if (existing[0]) return existing[0];
  const now = Date.now();
  const session: SessionRecord = {
    id: id(),
    worldId,
    characterId,
    conversationType: 'online',
    title: '线上',
    createdAt: now,
    updatedAt: now,
  };
  await db.sessions.add(session);
  return session;
}

export async function listOnlineSessions(worldId: string) {
  const rows = await db.sessions.where('worldId').equals(worldId).filter((row) => row.conversationType === 'online').toArray();
  const unique = new Map<string, SessionRecord>();
  for (const row of rows.sort((a, b) => a.createdAt - b.createdAt)) {
    if (!unique.has(row.characterId)) unique.set(row.characterId, row);
  }
  return [...unique.values()];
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
