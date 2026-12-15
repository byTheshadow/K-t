export type MonthDef = { name: string; days: number };

/** 日子的写法。流速仍由 mode/speed 决定；古风与西幻默认跟地球一样快。 */
export type CalendarFace = 'gregorian' | 'guofeng' | 'xihuan' | 'custom';

const EARTH_MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const HAN_DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const SHI_CHEN = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

export type CalendarDraft = {
  mode: 'sync' | 'custom' | 'free';
  face?: CalendarFace;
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

function earthMonths(names: string[]): MonthDef[] {
  return names.map((name, index) => ({ name, days: EARTH_MONTH_DAYS[index] ?? 30 }));
}

export const GREGORIAN_MONTHS = earthMonths([
  '一月',
  '二月',
  '三月',
  '四月',
  '五月',
  '六月',
  '七月',
  '八月',
  '九月',
  '十月',
  '十一月',
  '十二月',
]);

export const GUOFENG_MONTHS = earthMonths([
  '正月',
  '二月',
  '三月',
  '四月',
  '五月',
  '六月',
  '七月',
  '八月',
  '九月',
  '十月',
  '冬月',
  '腊月',
]);

export const XIHUAN_MONTHS = earthMonths([
  '晨曦月',
  '播种月',
  '花冠月',
  '长光月',
  '盛阳月',
  '干草月',
  '收获月',
  '落叶月',
  '雾纱月',
  '霜铸月',
  '炉火月',
  '静雪月',
]);

export const GREGORIAN_WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
export const GUOFENG_WEEK = ['日曜日', '月曜日', '火曜日', '水曜日', '木曜日', '金曜日', '土曜日'];
export const XIHUAN_WEEK = ['日曜', '月曜', '火曜', '水曜', '木曜', '金曜', '土曜'];

export const GUOFENG_FESTIVALS = [
  { name: '元日', month: 0, day: 1 },
  { name: '上元', month: 0, day: 15 },
  { name: '端午', month: 4, day: 5 },
  { name: '七夕', month: 6, day: 7 },
  { name: '中秋', month: 7, day: 15 },
  { name: '重阳', month: 8, day: 9 },
  { name: '除夕', month: 11, day: 31 },
];

export const XIHUAN_FESTIVALS = [
  { name: '岁首点燃', month: 0, day: 1 },
  { name: '花冠祭', month: 2, day: 21 },
  { name: '收获宴', month: 6, day: 1 },
  { name: '冬至长夜', month: 11, day: 21 },
];

export function calendarFaceOf(calendar: Pick<CalendarDraft, 'face' | 'mode'>): CalendarFace {
  return calendar.face ?? (calendar.mode === 'sync' ? 'gregorian' : 'custom');
}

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

export const clampInt = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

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

export function hanYear(year: number): string {
  const value = Math.max(0, Math.floor(year));
  if (value === 1) return '元';
  if (value < 10) return HAN_DIGITS[value] ?? String(value);
  if (value === 10) return '十';
  if (value < 20) return `十${HAN_DIGITS[value - 10]}`;
  if (value < 100) {
    const tens = Math.floor(value / 10);
    const ones = value % 10;
    return `${HAN_DIGITS[tens]}十${ones ? HAN_DIGITS[ones] : ''}`;
  }
  return String(value);
}

export function classicDay(day: number): string {
  const value = Math.max(1, Math.floor(day));
  if (value === 31) return '卅一';
  if (value === 30) return '三十';
  if (value === 20) return '二十';
  if (value === 10) return '初十';
  if (value < 10) return `初${HAN_DIGITS[value]}`;
  if (value < 20) return `十${HAN_DIGITS[value - 10]}`;
  if (value < 30) return `廿${HAN_DIGITS[value - 20]}`;
  return String(value);
}

/** 子初 / 子正：两小时一个时辰，奇数点为初、偶数点为正。 */
export function shiChenLabel(hour: number, minute: number): string {
  const safeHour = ((Math.floor(hour) % 24) + 24) % 24;
  const index = Math.floor((((safeHour + 1) % 24) / 2));
  const half = safeHour % 2 === 0 ? '正' : '初';
  const mark = Math.min(3, Math.floor(Math.max(0, minute) / 15));
  const ticks = ['', '一刻', '二刻', '三刻'];
  return `${SHI_CHEN[index] ?? '子'}${half}${ticks[mark] ? ` ${ticks[mark]}` : ''}`;
}

export function formatEraYear(era: string, year: number, face?: CalendarFace): string {
  const clean = era.trim();
  if (face === 'guofeng') {
    return clean ? `${clean}${hanYear(year)}年` : `${hanYear(year)}年`;
  }
  if (face === 'xihuan') {
    return clean ? `${clean} ${year}` : `${year}`;
  }
  return clean ? `${clean} ${year} 年` : `${year} 年`;
}

export function formatWorld(calendar: CalendarDraft, clock: WorldClock) {
  const face = calendarFaceOf(calendar);
  const year = formatEraYear(calendar.era, clock.year, face);
  const civil = `${pad2(clock.hour)}:${pad2(clock.minute)}:${pad2(clock.second)}`;
  const time = face === 'guofeng' ? shiChenLabel(clock.hour, clock.minute) : civil;
  if (clock.sync || !clock.months) {
    return {
      face,
      year,
      date: `${clock.month + 1} 月 ${clock.day} 日`,
      weekday: calendar.week[clock.weekday] ?? GREGORIAN_WEEK[clock.weekday] ?? '',
      time,
      civil,
    };
  }
  const month = clock.months[clock.month];
  const date =
    face === 'guofeng'
      ? `${month?.name || '正月'} ${classicDay(clock.day)}`
      : `${monthName(month?.name ?? '')} ${clock.day} 日`;
  return {
    face,
    year,
    date,
    weekday: weekdayName(calendar, clock.weekday),
    time,
    civil,
  };
}

export function applyCalendarFace(calendar: CalendarDraft, face: CalendarFace, today = new Date()): CalendarDraft {
  const engine: CalendarDraft['mode'] = calendar.mode === 'free' ? 'free' : face === 'gregorian' ? 'sync' : 'custom';
  const todayAnchor = {
    month: today.getMonth(),
    day: Math.min(today.getDate(), EARTH_MONTH_DAYS[today.getMonth()] ?? 28),
  };
  const shared = {
    ...calendar,
    face,
    mode: engine,
    speed: face === 'custom' ? calendar.speed || 1 : 1,
    pause: engine === 'free' ? true : false,
    anchor: todayAnchor,
  };

  if (face === 'gregorian') {
    return {
      ...shared,
      era: '',
      year: today.getFullYear(),
      origin: '',
      months: GREGORIAN_MONTHS.map((month) => ({ ...month })),
      week: [...GREGORIAN_WEEK],
      specialDays: [],
      leap: { on: false, every: 4, days: 1, name: '' },
    };
  }

  if (face === 'guofeng') {
    return {
      ...shared,
      era: calendarFaceOf(calendar) === 'guofeng' && calendar.era.trim() ? calendar.era : '永安',
      year: calendarFaceOf(calendar) === 'guofeng' ? calendar.year : 7,
      origin: '',
      months: GUOFENG_MONTHS.map((month) => ({ ...month })),
      week: [...GUOFENG_WEEK],
      specialDays: GUOFENG_FESTIVALS.map((day) => ({ ...day })),
      leap: { on: false, every: 4, days: 1, name: '闰余' },
    };
  }

  if (face === 'xihuan') {
    return {
      ...shared,
      era: calendarFaceOf(calendar) === 'xihuan' && calendar.era.trim() ? calendar.era : '第三纪元',
      year: calendarFaceOf(calendar) === 'xihuan' ? calendar.year : 384,
      origin: '',
      months: XIHUAN_MONTHS.map((month) => ({ ...month })),
      week: [...XIHUAN_WEEK],
      specialDays: XIHUAN_FESTIVALS.map((day) => ({ ...day })),
      leap: { on: false, every: 4, days: 1, name: '闰日' },
    };
  }

  return {
    ...shared,
    mode: engine === 'sync' ? 'custom' : engine,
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
    face: 'gregorian',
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
