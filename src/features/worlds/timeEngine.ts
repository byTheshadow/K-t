import type { CalendarDraft, CalendarFace, MonthDef, WorldClock } from './worldCalendar';
import {
  absOf,
  applyCalendarFace,
  calendarFaceOf,
  clampInt,
  createCalendarDraft,
  formatWorld,
  fromAbs,
  GREGORIAN_MONTHS,
  GREGORIAN_WEEK,
  monthsOf,
  pad2,
  weekLength,
  worldNow,
} from './worldCalendar';

export const MIN_HOURS_PER_DAY = 1;
export const MAX_HOURS_PER_DAY = 72;

/** 运行中的世界时间引擎。显示层字段沿用 CalendarDraft；此刻只由 tick 锚点推出。 */
export type TimeEngine = CalendarDraft & {
  hoursPerDay: number;
  realUnixMs: number;
  worldTick: number;
  frozenTick: number | null;
  inWorld: boolean;
};

function isDraft(value: unknown): value is CalendarDraft {
  if (!value || typeof value !== 'object') return false;
  const row = value as CalendarDraft;
  return (row.mode === 'sync' || row.mode === 'custom' || row.mode === 'free') && Array.isArray(row.months) && Array.isArray(row.week);
}

export function clampHoursPerDay(value: number) {
  return clampInt(Math.round(value), MIN_HOURS_PER_DAY, MAX_HOURS_PER_DAY);
}

export function secondsPerDay(hoursPerDay: number) {
  return clampHoursPerDay(hoursPerDay) * 3600;
}

export function pausesOnHall(engine: Pick<CalendarDraft, 'mode' | 'pause'>) {
  if (engine.mode === 'sync') return false;
  return engine.mode === 'free' || Boolean(engine.pause);
}

export function tickFromParts(
  calendar: CalendarDraft,
  hoursPerDay: number,
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
) {
  const hours = clampHoursPerDay(hoursPerDay);
  const y = Math.max(1, Math.floor(year) || 1);
  const months = monthsOf(calendar, y);
  const m = clampInt(month, 0, Math.max(0, months.length - 1));
  const d = clampInt(day, 1, months[m]?.days ?? 1);
  const abs = absOf(calendar, y, m, d);
  const h = clampInt(hour, 0, hours - 1);
  const min = clampInt(minute, 0, 59);
  const sec = clampInt(second, 0, 59);
  return abs * secondsPerDay(hours) + h * 3600 + min * 60 + sec;
}

export function engineHours(engine: Pick<TimeEngine, 'mode' | 'hoursPerDay'> | Pick<CalendarDraft, 'mode'> & { hoursPerDay?: number }) {
  if (engine.mode === 'sync') return 24;
  return clampHoursPerDay(Number(engine.hoursPerDay) || 24);
}

export function tickOfClock(
  calendar: CalendarDraft,
  hoursPerDay: number,
  clock: Pick<WorldClock, 'year' | 'month' | 'day' | 'hour' | 'minute' | 'second'>,
) {
  return tickFromParts(calendar, hoursPerDay, clock.year, clock.month, clock.day, clock.hour, clock.minute, clock.second);
}

export function dayStartTick(calendar: CalendarDraft, hoursPerDay: number, year: number, month: number, day: number) {
  return tickFromParts(calendar, hoursPerDay, year, month, day, 0, 0, 0);
}

export function clockFromTick(calendar: CalendarDraft, hoursPerDay: number, tick: number): WorldClock {
  const hours = clampHoursPerDay(hoursPerDay);
  const daySecs = secondsPerDay(hours);
  const safe = Math.max(0, Math.floor(tick));
  const abs = Math.floor(safe / daySecs);
  const rest = safe - abs * daySecs;
  const position = fromAbs(calendar, abs);
  const week = weekLength(calendar);
  return {
    sync: false,
    year: position.year,
    month: position.month,
    day: position.day,
    weekday: ((abs % week) + week) % week,
    hour: Math.floor(rest / 3600),
    minute: Math.floor((rest % 3600) / 60),
    second: Math.floor(rest % 60),
    months: position.months,
    abs,
  };
}

export function currentWorldTick(engine: TimeEngine, nowMs: number) {
  if (engine.mode === 'sync') return engine.worldTick;
  if (!engine.inWorld && pausesOnHall(engine) && engine.frozenTick != null) return engine.frozenTick;
  const speed = engine.mode === 'free' ? 1 : engine.speed || 1;
  const elapsed = Math.max(0, nowMs - engine.realUnixMs) / 1000;
  return Math.max(0, engine.worldTick + elapsed * speed);
}

export function engineClock(engine: TimeEngine, nowMs: number): WorldClock {
  if (engine.mode === 'sync') return worldNow({ ...engine, mode: 'sync' }, 0, nowMs);
  return clockFromTick(engine, engine.hoursPerDay, currentWorldTick(engine, nowMs));
}

function copyDraft(calendar: CalendarDraft): CalendarDraft {
  return {
    mode: calendar.mode,
    face: calendar.face,
    era: calendar.era ?? '',
    year: Math.max(1, Math.floor(calendar.year) || 1),
    origin: calendar.origin ?? '',
    months: (calendar.months.length ? calendar.months : GREGORIAN_MONTHS).map((month) => ({
      name: month.name,
      days: Math.max(1, Math.floor(month.days) || 1),
    })),
    week: (calendar.week.length ? calendar.week : GREGORIAN_WEEK).map((name) => name),
    specialDays: (calendar.specialDays ?? []).map((day) => ({ ...day })),
    leap: {
      on: Boolean(calendar.leap?.on),
      every: Math.max(1, Math.floor(calendar.leap?.every) || 4),
      days: Math.max(1, Math.floor(calendar.leap?.days) || 1),
      name: calendar.leap?.name ?? '',
    },
    speed: Math.min(100, Math.max(0.1, Number(calendar.speed) || 1)),
    pause: Boolean(calendar.pause),
    anchor: {
      month: Math.max(0, Math.floor(calendar.anchor?.month) || 0),
      day: Math.max(1, Math.floor(calendar.anchor?.day) || 1),
    },
  };
}

export function sealTimeEngine(raw: unknown, nowMs = Date.now()): TimeEngine {
  const draft = copyDraft(isDraft(raw) ? raw : createCalendarDraft(GREGORIAN_MONTHS, GREGORIAN_WEEK));
  const prior = raw && typeof raw === 'object' ? (raw as Partial<TimeEngine>) : {};
  const hoursPerDay = clampHoursPerDay(Number(prior.hoursPerDay) || 24);
  if (typeof prior.realUnixMs === 'number' && Number.isFinite(prior.realUnixMs) && typeof prior.worldTick === 'number' && Number.isFinite(prior.worldTick)) {
    return {
      ...draft,
      hoursPerDay,
      realUnixMs: prior.realUnixMs,
      worldTick: Math.max(0, prior.worldTick),
      frozenTick: typeof prior.frozenTick === 'number' ? prior.frozenTick : null,
      inWorld: Boolean(prior.inWorld),
    };
  }
  const tick = tickFromParts(draft, hoursPerDay, draft.year, draft.anchor.month, draft.anchor.day);
  const freeze = pausesOnHall(draft);
  return {
    ...draft,
    hoursPerDay,
    realUnixMs: nowMs,
    worldTick: tick,
    frozenTick: freeze ? tick : null,
    inWorld: false,
  };
}

export function enterWorld(raw: unknown, nowMs = Date.now()): TimeEngine {
  const engine = sealTimeEngine(raw, nowMs);
  if (engine.mode === 'sync') return { ...engine, inWorld: true };
  if (engine.frozenTick != null) {
    return {
      ...engine,
      inWorld: true,
      worldTick: engine.frozenTick,
      realUnixMs: nowMs,
      frozenTick: null,
    };
  }
  return { ...engine, inWorld: true };
}

export function leaveWorld(raw: unknown, nowMs = Date.now()): TimeEngine {
  const engine = sealTimeEngine(raw, nowMs);
  if (!engine.inWorld) return engine;
  const tick = currentWorldTick(engine, nowMs);
  if (pausesOnHall(engine)) {
    return { ...engine, inWorld: false, worldTick: tick, realUnixMs: nowMs, frozenTick: tick };
  }
  return { ...engine, inWorld: false, worldTick: tick, realUnixMs: nowMs, frozenTick: null };
}

export function setEngineMode(engine: TimeEngine, mode: CalendarDraft['mode'], nowMs = Date.now()): TimeEngine {
  const current = sealTimeEngine(engine, nowMs);
  if (mode === current.mode) return { ...current, mode };
  if (mode === 'sync') {
    return { ...current, mode: 'sync', pause: false, inWorld: current.inWorld };
  }
  if (current.mode === 'sync') return alignFromDevice({ ...current, mode }, nowMs);
  return {
    ...current,
    mode,
    pause: mode === 'free' ? true : current.pause,
    speed: mode === 'free' ? 1 : current.speed,
  };
}

function alignFromDevice(engine: TimeEngine, nowMs: number): TimeEngine {
  const date = new Date(nowMs);
  const hours = clampHoursPerDay(engine.hoursPerDay);
  const year = calendarFaceOf(engine) === 'gregorian' ? Math.max(1, date.getFullYear()) : Math.max(1, engine.year);
  const months = monthsOf(engine, year);
  const month = clampInt(date.getMonth(), 0, Math.max(0, months.length - 1));
  const day = clampInt(date.getDate(), 1, months[month]?.days ?? 1);
  const hour = Math.min(hours - 1, Math.floor(((date.getHours() + date.getMinutes() / 60) / 24) * hours));
  const tick = tickFromParts(engine, hours, year, month, day, hour, date.getMinutes(), date.getSeconds());
  return {
    ...engine,
    year,
    anchor: { month, day },
    realUnixMs: nowMs,
    worldTick: tick,
    frozenTick: engine.inWorld || !pausesOnHall(engine) ? null : tick,
  };
}

export function setWorldNow(
  engine: TimeEngine,
  next: { year: number; month: number; day: number; hour: number; minute: number },
  nowMs = Date.now(),
): TimeEngine {
  if (engine.mode === 'sync') return engine;
  const tick = tickFromParts(engine, engine.hoursPerDay, next.year, next.month, next.day, next.hour, next.minute, 0);
  return {
    ...engine,
    year: Math.max(1, Math.floor(next.year) || 1),
    anchor: { month: next.month, day: next.day },
    worldTick: tick,
    realUnixMs: nowMs,
    frozenTick: engine.inWorld || !pausesOnHall(engine) ? null : tick,
  };
}

/** 只换日子的写法与月名，不改运行态、不重算 tick。 */
export function paintEngineFace(engine: TimeEngine, face: CalendarFace): TimeEngine {
  const painted = applyCalendarFace(engine, face);
  return {
    ...engine,
    face,
    era: painted.era,
    origin: painted.origin,
    months: painted.months,
    week: painted.week,
    specialDays: painted.specialDays,
    leap: painted.leap,
  };
}

export function definitionWouldRemap(from: TimeEngine, to: TimeEngine) {
  if (clampHoursPerDay(from.hoursPerDay) !== clampHoursPerDay(to.hoursPerDay)) return true;
  if (Boolean(from.leap.on) !== Boolean(to.leap.on)) return true;
  if (from.leap.on && (from.leap.every !== to.leap.every || from.leap.days !== to.leap.days)) return true;
  if (from.week.length !== to.week.length) return true;
  if (from.months.length !== to.months.length) return true;
  return from.months.some((month, index) => month.days !== to.months[index]?.days);
}

export function formatEngine(engine: TimeEngine, clock: WorldClock) {
  const formatted = formatWorld(engine, clock);
  if (clampHoursPerDay(engine.hoursPerDay) !== 24 && calendarFaceOf(engine) === 'guofeng') {
    return { ...formatted, time: formatted.civil };
  }
  return formatted;
}

function dayPeriod(hour: number, hoursPerDay: number) {
  const span = clampHoursPerDay(hoursPerDay);
  const t = ((hour % span) + span) % span / span;
  if (t < 0.22 || t >= 0.88) return '夜晚';
  if (t < 0.32) return '清晨';
  if (t < 0.72) return '白昼';
  return '黄昏';
}

export function aiTimeLine(raw: unknown, nowMs = Date.now()): string {
  const engine = sealTimeEngine(raw, nowMs);
  if (engine.mode === 'sync') {
    const date = new Date(nowMs);
    return `当前现实时间：${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${pad2(date.getHours())}:${pad2(date.getMinutes())}（${dayPeriod(date.getHours(), 24)}）。`;
  }
  const clock = engineClock(engine, nowMs);
  const formatted = formatEngine(engine, clock);
  return `当前世界时间：${formatted.year} ${formatted.date} ${formatted.weekday} ${formatted.time}（${dayPeriod(clock.hour, engine.hoursPerDay)}）。`;
}

export function engineSummary(raw: unknown) {
  if (!raw || typeof raw !== 'object') return '尚未写入时间规则。';
  const engine = sealTimeEngine(raw);
  const face = calendarFaceOf(engine);
  const faceName = face === 'guofeng' ? '古风历' : face === 'xihuan' ? '西幻历' : face === 'custom' ? '自拟历' : '公历';
  const mode = engine.mode === 'sync' ? '与现实同步' : engine.mode === 'free' ? '只在进入时走' : '自建日历';
  const frozen = !engine.inWorld && pausesOnHall(engine) && engine.frozenTick != null;
  return `${engine.era.trim() || '未名纪年'} · ${faceName} · ${mode}${engine.mode === 'custom' ? ` · ×${engine.speed}` : ''}${frozen ? ' · 已在大厅暂停' : ''}`;
}

export function monthOptions(engine: TimeEngine, year: number): MonthDef[] {
  return monthsOf(engine, year);
}
