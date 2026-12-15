import { db, type CalendarEventRecord, type CalendarRecur } from './db';
import {
  clockFromTick,
  dayStartTick,
  engineHours,
  secondsPerDay,
  type TimeEngine,
} from '../features/worlds/timeEngine';
import { monthsOf, weekLength } from '../features/worlds/worldCalendar';

export type CalendarScope = 'this' | 'future';

export type CalendarOccurrence = CalendarEventRecord & {
  occurrenceStart: number;
  occurrenceEnd: number;
};

function id() {
  return crypto.randomUUID();
}

function durationOf(event: CalendarEventRecord) {
  return Math.max(1, event.endTick - event.startTick);
}

export function addRecurTick(engine: TimeEngine, startTick: number, recur: Exclude<CalendarRecur, 'none'>) {
  const hours = engineHours(engine);
  const day = secondsPerDay(hours);
  if (recur === 'day') return startTick + day;
  if (recur === 'week') return startTick + day * weekLength(engine);
  const clock = clockFromTick(engine, hours, startTick);
  const timeOfDay = startTick - dayStartTick(engine, hours, clock.year, clock.month, clock.day);
  if (recur === 'month') {
    let year = clock.year;
    let month = clock.month + 1;
    let months = monthsOf(engine, year);
    if (month >= months.length) {
      year += 1;
      month = 0;
      months = monthsOf(engine, year);
    }
    const dayNo = Math.min(clock.day, months[month]?.days ?? 1);
    return dayStartTick(engine, hours, year, month, dayNo) + timeOfDay;
  }
  const year = clock.year + 1;
  const months = monthsOf(engine, year);
  const month = Math.min(clock.month, Math.max(0, months.length - 1));
  const dayNo = Math.min(clock.day, months[month]?.days ?? 1);
  return dayStartTick(engine, hours, year, month, dayNo) + timeOfDay;
}

function jumpToRange(engine: TimeEngine, event: CalendarEventRecord, rangeStart: number) {
  if (event.recur === 'none' || event.startTick >= rangeStart) return event.startTick;
  const hours = engineHours(engine);
  const day = secondsPerDay(hours);
  if (event.recur === 'day') {
    const skip = Math.ceil((rangeStart - event.startTick) / day);
    return event.startTick + Math.max(0, skip) * day;
  }
  if (event.recur === 'week') {
    const step = day * weekLength(engine);
    const skip = Math.ceil((rangeStart - event.startTick) / step);
    return event.startTick + Math.max(0, skip) * step;
  }
  let tick = event.startTick;
  let guard = 0;
  while (tick < rangeStart && guard < 8000) {
    const next = addRecurTick(engine, tick, event.recur);
    if (next <= tick) break;
    tick = next;
    guard += 1;
  }
  return tick;
}

export function expandEvents(
  engine: TimeEngine,
  events: CalendarEventRecord[],
  rangeStart: number,
  rangeEnd: number,
  nowTick: number,
): CalendarOccurrence[] {
  const out: CalendarOccurrence[] = [];
  for (const event of events) {
    const length = durationOf(event);
    const skipped = new Set(event.skipTicks);
    if (event.recur === 'none') {
      if (event.startTick < rangeEnd && event.startTick + length > rangeStart && !skipped.has(event.startTick)) {
        out.push({
          ...event,
          occurrenceStart: event.startTick,
          occurrenceEnd: event.startTick + length,
          occurred: event.occurred || event.startTick + length <= nowTick,
        });
      }
      continue;
    }
    let tick = jumpToRange(engine, event, rangeStart);
    let guard = 0;
    while (tick < rangeEnd && guard < 400) {
      if (event.untilTick != null && tick > event.untilTick) break;
      if (tick + length > rangeStart && !skipped.has(tick)) {
        out.push({
          ...event,
          occurrenceStart: tick,
          occurrenceEnd: tick + length,
          occurred: event.occurred || tick + length <= nowTick,
        });
      }
      const next = addRecurTick(engine, tick, event.recur);
      if (next <= tick) break;
      tick = next;
      guard += 1;
    }
  }
  return out.sort((a, b) => a.occurrenceStart - b.occurrenceStart || a.title.localeCompare(b.title, 'zh'));
}

export async function listCalendarEvents(worldId: string) {
  return db.calendarEvents.where('worldId').equals(worldId).toArray();
}

/** 角色 AI 只拿自己写的、或写明与自己有关的。 */
export async function listCalendarEventsForCharacter(worldId: string, characterId: string) {
  const rows = await listCalendarEvents(worldId);
  return rows.filter(
    (row) =>
      (row.authorKind === 'character' && row.characterId === characterId) || row.relatedCharacterIds.includes(characterId),
  );
}

export async function putCalendarEvent(input: Omit<CalendarEventRecord, 'id' | 'createdAt' | 'updatedAt' | 'seriesId' | 'skipTicks' | 'occurred'> & {
  id?: string;
  seriesId?: string;
  skipTicks?: number[];
  occurred?: boolean;
}) {
  const now = Date.now();
  const existing = input.id ? await db.calendarEvents.get(input.id) : undefined;
  const next: CalendarEventRecord = {
    id: existing?.id ?? input.id ?? id(),
    worldId: input.worldId,
    authorKind: input.authorKind,
    characterId: input.authorKind === 'character' ? input.characterId : undefined,
    relatedCharacterIds: [...new Set(input.relatedCharacterIds.filter(Boolean))],
    title: input.title.trim() || '未命名',
    notes: input.notes.trim(),
    allDay: Boolean(input.allDay),
    startTick: Math.max(0, Math.floor(input.startTick)),
    endTick: Math.max(Math.floor(input.startTick) + 1, Math.floor(input.endTick)),
    recur: input.recur,
    untilTick: input.untilTick == null ? null : Math.max(0, Math.floor(input.untilTick)),
    seriesId: existing?.seriesId ?? input.seriesId ?? '',
    skipTicks: input.skipTicks ?? existing?.skipTicks ?? [],
    occurred: Boolean(input.occurred ?? existing?.occurred),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  if (!next.seriesId) next.seriesId = next.id;
  await db.calendarEvents.put(next);
  return next;
}

export async function skipOccurrence(eventId: string, occurrenceStart: number) {
  const row = await db.calendarEvents.get(eventId);
  if (!row) return;
  if (row.recur === 'none') {
    await db.calendarEvents.delete(eventId);
    return;
  }
  if (!row.skipTicks.includes(occurrenceStart)) {
    await db.calendarEvents.put({ ...row, skipTicks: [...row.skipTicks, occurrenceStart], updatedAt: Date.now() });
  }
}

export async function closeSeriesBefore(eventId: string, occurrenceStart: number, engine: TimeEngine) {
  const row = await db.calendarEvents.get(eventId);
  if (!row || row.recur === 'none') return;
  const hours = engineHours(engine);
  const clock = clockFromTick(engine, hours, occurrenceStart);
  const prevEnd = dayStartTick(engine, hours, clock.year, clock.month, clock.day) - 1;
  await db.calendarEvents.put({ ...row, untilTick: Math.max(row.startTick, prevEnd), updatedAt: Date.now() });
}

export async function deleteCalendarEvent(eventId: string) {
  await db.calendarEvents.delete(eventId);
}

export async function applyEventEdit(
  engine: TimeEngine,
  previous: CalendarOccurrence,
  next: Omit<CalendarEventRecord, 'id' | 'createdAt' | 'updatedAt' | 'seriesId' | 'skipTicks' | 'occurred'> & {
    skipTicks?: number[];
    occurred?: boolean;
  },
  scope: CalendarScope,
) {
  if (previous.recur === 'none' || scope === 'this') {
    if (previous.recur !== 'none') await skipOccurrence(previous.id, previous.occurrenceStart);
    return putCalendarEvent({
      ...next,
      recur: 'none',
      untilTick: null,
      seriesId: id(),
    });
  }
  if (previous.occurrenceStart === previous.startTick) {
    return putCalendarEvent({ ...next, id: previous.id, seriesId: previous.seriesId, skipTicks: [] });
  }
  await closeSeriesBefore(previous.id, previous.occurrenceStart, engine);
  return putCalendarEvent({
    ...next,
    seriesId: id(),
    skipTicks: [],
  });
}

export async function applyEventDelete(engine: TimeEngine, occurrence: CalendarOccurrence, scope: CalendarScope) {
  if (occurrence.recur === 'none' || scope === 'this') {
    await skipOccurrence(occurrence.id, occurrence.occurrenceStart);
    return;
  }
  if (occurrence.occurrenceStart === occurrence.startTick) {
    await deleteCalendarEvent(occurrence.id);
    return;
  }
  await closeSeriesBefore(occurrence.id, occurrence.occurrenceStart, engine);
}

export async function clearCalendarForWorld(worldId: string) {
  await db.calendarEvents.where('worldId').equals(worldId).delete();
}
