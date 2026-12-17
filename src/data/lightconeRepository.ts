import { db, type CalendarEventRecord, type LightconeRecord } from './db';
import { addRecurTick } from './calendarRepository';
import {
  currentWorldTick,
  engineClock,
  engineHours,
  sealTimeEngine,
  tickFromParts,
  type TimeEngine,
} from '../features/worlds/timeEngine';

function durationOf(event: CalendarEventRecord) {
  return Math.max(1, event.endTick - event.startTick);
}

export function harvestNowTick(engine: TimeEngine, nowMs = Date.now()) {
  const sealed = sealTimeEngine(engine);
  const hours = engineHours(sealed);
  const clock = engineClock(sealed, nowMs);
  if (sealed.mode === 'sync') {
    return tickFromParts(sealed, hours, clock.year, clock.month, clock.day, clock.hour, clock.minute, clock.second);
  }
  return currentWorldTick(sealed, nowMs);
}

/** 系列第一次真正发生的开始刻度；被跳过的 occurrence 不算。 */
export function firstOccurrenceStart(engine: TimeEngine, event: CalendarEventRecord): number | null {
  const skipped = new Set(event.skipTicks);
  if (event.recur === 'none') return skipped.has(event.startTick) ? null : event.startTick;
  let tick = event.startTick;
  let guard = 0;
  while (guard < 8000) {
    if (event.untilTick != null && tick > event.untilTick) return null;
    if (!skipped.has(tick)) return tick;
    const next = addRecurTick(engine, tick, event.recur);
    if (next <= tick) return null;
    tick = next;
    guard += 1;
  }
  return null;
}

export async function listLightcone(worldId: string) {
  const rows = await db.lightconeEvents.where('worldId').equals(worldId).toArray();
  return rows.sort((a, b) => b.startTick - a.startTick || a.title.localeCompare(b.title, 'zh'));
}

export async function harvestLightcone(worldId: string, engine: TimeEngine, nowMs = Date.now()) {
  const sealed = sealTimeEngine(engine);
  const nowTick = harvestNowTick(sealed, nowMs);
  const events = await db.calendarEvents.where('worldId').equals(worldId).toArray();
  const existing = await db.lightconeEvents.where('worldId').equals(worldId).toArray();
  const bySeries = new Map(existing.map((row) => [row.seriesId, row]));
  const writes: LightconeRecord[] = [];
  const calendarUpdates: CalendarEventRecord[] = [];

  for (const event of events) {
    const start = firstOccurrenceStart(sealed, event);
    if (start == null) continue;
    const end = start + durationOf(event);
    if (end > nowTick) continue;
    if (!event.occurred) {
      calendarUpdates.push({ ...event, occurred: true, updatedAt: Date.now() });
    }
    if (bySeries.has(event.seriesId)) continue;
    const row: LightconeRecord = {
      id: crypto.randomUUID(),
      worldId,
      seriesId: event.seriesId,
      sourceEventId: event.id,
      title: event.title,
      notes: event.notes,
      allDay: event.allDay,
      startTick: start,
      endTick: end,
      authorKind: event.authorKind,
      characterId: event.characterId,
      relatedCharacterIds: [...event.relatedCharacterIds],
      fallenAtTick: nowTick,
      createdAt: Date.now(),
    };
    bySeries.set(event.seriesId, row);
    writes.push(row);
  }

  if (!writes.length && !calendarUpdates.length) return existing.sort((a, b) => b.startTick - a.startTick);

  await db.transaction('rw', db.lightconeEvents, db.calendarEvents, async () => {
    if (writes.length) await db.lightconeEvents.bulkAdd(writes);
    if (calendarUpdates.length) await db.calendarEvents.bulkPut(calendarUpdates);
  });
  return listLightcone(worldId);
}

export async function clearLightconeForWorld(worldId: string) {
  await db.lightconeEvents.where('worldId').equals(worldId).delete();
}
