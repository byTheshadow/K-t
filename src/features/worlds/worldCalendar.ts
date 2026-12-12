export type MonthDef = { name: string; days: number };

export type CalendarDraft = {
  mode: 'sync' | 'custom' | 'free';
  era: string;
  year: number;
  origin: string;
  months: MonthDef[];
  week: string[];
  specialDays: { name: string; month: number; day: number }[];
  leap: { on: boolean; every: number; days: number; name: string };
  speed: number;
  pause: boolean;
  anchor: { month: number; day: number };
};

export type WorldClock = {
  sync: boolean;
  year: number;
  month: number;
  day: number;
  weekday: number;
  hour: number;
  minute: number;
  second: number;
  months: MonthDef[] | null;
  abs: number;
};

export const pad2 = (value: number) => String(value).padStart(2, '0');

const clampInt = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** 某一年实际使用的月份表：开启闰期且命中间隔年时，在年末追加一段闰期。 */
export function monthsOf(calendar: CalendarDraft, year: number): MonthDef[] {
  const safeMonths =
    calendar.months.length > 0
      ? calendar.months.map((month) => ({ name: month.name, days: Math.max(1, Math.floor(month.days) || 1) }))
      : [{ name: '一月', days: 30 }];
  const leap = calendar.leap;
  if (leap.on && leap.every > 0 && year % leap.every === 0) {
    safeMonths.push({ name: leap.name.trim() || '闰期', days: Math.max(1, Math.floor(leap.days) || 1) });
  }
  return safeMonths;
}

export function yearLength(calendar: CalendarDraft, year: number): number {
  return monthsOf(calendar, year).reduce((total, month) => total + month.days, 0);
}

/** 从第 1 年第 1 月第 1 日起算的绝对天数（底层稳定时间刻度，与日历显示解耦）。 */
export function absOf(calendar: CalendarDraft, year: number, month: number, day: number): number {
  let total = 0;
  for (let index = 1; index < year; index += 1) total += yearLength(calendar, index);
  const months = monthsOf(calendar, year);
  for (let index = 0; index < month && index < months.length; index += 1) total += months[index].days;
  return total + (day - 1);
}

export function fromAbs(calendar: CalendarDraft, abs: number): { year: number; month: number; day: number; months: MonthDef[] } {
  let rest = Math.max(0, abs);
  let year = 1;
  for (;;) {
    const length = yearLength(calendar, year);
    if (rest < length || year > 99999) break;
    rest -= length;
    year += 1;
  }
  const months = monthsOf(calendar, year);
  let month = 0;
  while (month < months.length - 1 && rest >= months[month].days) {
    rest -= months[month].days;
    month += 1;
  }
  return { year, month, day: Math.floor(rest) + 1, months };
}

export function anchorAbs(calendar: CalendarDraft): number {
  const year = Math.max(1, Math.floor(calendar.year) || 1);
  const months = monthsOf(calendar, year);
  const month = clampInt(calendar.anchor.month, 0, Math.max(0, months.length - 1));
  const day = clampInt(calendar.anchor.day, 1, months[month]?.days ?? 1);
  return absOf(calendar, year, month, day);
}

export function weekLength(calendar: CalendarDraft): number {
  return Math.max(1, calendar.week.length);
}

export function weekdayName(calendar: CalendarDraft, index: number): string {
  return calendar.week[index] ?? `第${index + 1}日`;
}

/** 世界此刻。originMs 是页面打开当天 0 点，用来把世界时间映射到现实。 */
export function worldNow(calendar: CalendarDraft, originMs: number, nowMs: number): WorldClock {
  if (calendar.mode === 'sync') {
    const date = new Date(nowMs);
    return {
      sync: true,
      year: date.getFullYear(),
      month: date.getMonth(),
      day: date.getDate(),
      weekday: date.getDay(),
      hour: date.getHours(),
      minute: date.getMinutes(),
      second: date.getSeconds(),
      months: null,
      abs: 0,
    };
  }

  const speed = calendar.mode === 'free' ? 1 : calendar.speed || 1;
  const seconds = anchorAbs(calendar) * 86400 + ((nowMs - originMs) / 1000) * speed;
  const day = Math.floor(seconds / 86400);
  const rest = seconds - day * 86400;
  const position = fromAbs(calendar, day);
  const week = weekLength(calendar);

  return {
    sync: false,
    year: position.year,
    month: position.month,
    day: position.day,
    weekday: ((day % week) + week) % week,
    hour: Math.floor(rest / 3600),
    minute: Math.floor((rest % 3600) / 60),
    second: Math.floor(rest % 60),
    months: position.months,
    abs: day,
  };
}

/** 月份名兜底：没有「月 / 期」后缀就补一个。 */
export function monthName(name: string): string {
  const clean = name.trim();
  if (!clean) return '月';
  return /[月期]$/.test(clean) ? clean : `${clean}月`;
}

export function formatEraYear(era: string, year: number): string {
  const clean = era.trim();
  return clean ? `${clean} ${year} 年` : `${year} 年`;
}

export function formatWorld(calendar: CalendarDraft, clock: WorldClock) {
  const year = formatEraYear(calendar.era, clock.year);
  const time = `${pad2(clock.hour)}:${pad2(clock.minute)}:${pad2(clock.second)}`;
  if (clock.sync || !clock.months) {
    return {
      year,
      date: `${clock.month + 1} 月 ${clock.day} 日`,
      weekday: calendar.week[clock.weekday] ?? '',
      time,
    };
  }
  const month = clock.months[clock.month];
  return {
    year,
    date: `${monthName(month?.name ?? '')} ${clock.day} 日`,
    weekday: weekdayName(calendar, clock.weekday),
    time,
  };
}

export function formatRealTime(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function formatRealDate(date: Date): string {
  return `${date.getFullYear()}.${pad2(date.getMonth() + 1)}.${pad2(date.getDate())}`;
}

/** 空白自定义日历起点：不含任何示例世界的纪年或故事文案。 */
export function createCalendarDraft(
  months: MonthDef[],
  week: string[],
  specialDays: { name: string; month: number; day: number }[] = [],
): CalendarDraft {
  return {
    mode: 'sync',
    era: '',
    year: 1,
    origin: '',
    months: months.map((month) => ({ ...month })),
    week: [...week],
    specialDays: specialDays.map((day) => ({ ...day })),
    leap: { on: false, every: 4, days: 1, name: '' },
    speed: 1,
    pause: false,
    anchor: { month: 0, day: 1 },
  };
}
