import type { DraftSource, WorldGenerationMode } from './worldGeneration';
import {
  CHARACTER_POOL,
  DEFAULT_MONTHS,
  DEFAULT_SPECIAL_DAYS,
  DEFAULT_WEEK,
  FIELD_DEFS,
  GREGORIAN_MONTHS,
  GREGORIAN_WEEK,
  type CharacterDraft,
  type FieldKey,
  type IdentityMode,
  type SectionKey,
} from './worldCreationContent';
import type { CalendarDraft } from './worldCalendar';

export type ListFieldKey = 'place' | 'rules' | 'hooks';

export type IdentityDraft = { mode: IdentityMode; name: string; note: string; knows: string[] };

export type ResultTab = 'ov' | 'world' | 'time' | 'cast' | 'rel' | 'self' | 'cf';

export type ResultItem = {
  id: string;
  label: string;
  value: string[];
  ai: boolean;
  runs: boolean;
  accepted: boolean;
  note?: string;
};

export type ResultConflict = {
  id: string;
  title: string;
  body: string;
  options: string[];
  pick: number;
};

export type ResultDraft = {
  tab: ResultTab;
  view: 'generating' | 'preview';
  progress: number;
  log: string[];
  ready: ResultTab[];
  items: Record<'world' | 'time' | 'cast' | 'rel' | 'self', ResultItem[]>;
  conflicts: ResultConflict[];
};

export type Draft = {
  mode: WorldGenerationMode;
  step: number;
  reach: number;
  text: Record<'bg' | 'era' | 'mood', string>;
  lists: Record<ListFieldKey, { id: string; text: string; ai: boolean }[]>;
  source: Record<FieldKey, DraftSource>;
  proposals: Partial<Record<FieldKey, number>>;
  calendar: CalendarDraft;
  candidates: CharacterDraft[];
  selected: string[];
  seeds: CharacterDraft[];
  seedIndex: number;
  identity: IdentityDraft;
  preferences: string[];
  taboo: string[];
  worldName: string;
  result: ResultDraft | null;
};

export type Patch = (updater: (draft: Draft) => Draft) => void;

export const DEFAULT_WORLD_NAME = '纸鹤渡';

function emptyCharacter(id: string, name: string): CharacterDraft {
  return { id, name, role: '', look: '', traits: [], voice: '', line: '', goal: '', relations: [] };
}

export function createDraft(): Draft {
  return {
    mode: 'characters-to-world',
    step: -1,
    reach: 0,
    text: {
      bg: '',
      era: '',
      mood: '',
    },
    lists: {
      place: [],
      rules: [],
      hooks: [],
    },
    source: {
      bg: 'user',
      era: 'user',
      place: 'user',
      mood: 'user',
      rules: 'user',
      hooks: 'user',
    },
    proposals: {},
    calendar: {
      mode: 'custom',
      era: '雨历',
      year: 47,
      origin: '从第一只纸鹤飞过江算起',
      months: DEFAULT_MONTHS.map((month) => ({ ...month })),
      week: [...DEFAULT_WEEK],
      specialDays: DEFAULT_SPECIAL_DAYS.map((day) => ({ ...day })),
      leap: { on: true, every: 4, days: 15, name: '空月' },
      speed: 2,
      pause: false,
      anchor: { month: 1, day: 9 },
    },
    candidates: CHARACTER_POOL.map((character) => ({ ...character, traits: [...character.traits], relations: [] })),
    selected: ['c1', 'c2', 'c3'],
    seeds: [emptyCharacter('s1', '沈砚'), emptyCharacter('s2', '')],
    seedIndex: 0,
    identity: { mode: 'later', name: '', note: '', knows: [] },
    preferences: ['克制的情感'],
    taboo: ['血腥描写'],
    worldName: DEFAULT_WORLD_NAME,
    result: null,
  };
}

export const GREG_MONTHS = GREGORIAN_MONTHS;
export const GREG_WEEK = GREGORIAN_WEEK;
export const TEXT_FIELD_KEYS: FieldKey[] = ['bg', 'era', 'mood'];
export const LIST_FIELD_KEYS: ListFieldKey[] = ['place', 'rules', 'hooks'];

export function fieldLabel(key: FieldKey): string {
  return FIELD_DEFS.find((field) => field.key === key)?.name ?? key;
}

/** 这个世界现在填了多少项（用于「已填 n / 6」）。 */
export function filledCount(draft: Draft): number {
  let count = 0;
  if (draft.text.bg.trim()) count += 1;
  if (draft.text.era.trim()) count += 1;
  if (draft.text.mood.trim()) count += 1;
  if (draft.lists.place.length) count += 1;
  if (draft.lists.rules.length) count += 1;
  if (draft.lists.hooks.length) count += 1;
  return count;
}

function hasPlan(draft: Draft): boolean {
  const rules = draft.lists.rules.map((rule) => rule.text).join('|');
  return /雨季结束/.test(rules);
}

/** 生成预览：把草案拆成可逐项确认的条目，并找出彼此冲突的设定。 */
export function buildResult(draft: Draft, calendar: CalendarDraft): ResultDraft {
  const world: ResultItem[] = [];
  const time: ResultItem[] = [];
  const cast: ResultItem[] = [];
  const rel: ResultItem[] = [];
  const self: ResultItem[] = [];
  let index = 0;
  const nextId = () => `i${(index += 1)}`;

  const textFields: [FieldKey, string][] = [
    ['bg', draft.text.bg],
    ['era', draft.text.era],
    ['mood', draft.text.mood],
  ];
  for (const [key, value] of textFields) {
    const definition = FIELD_DEFS.find((field) => field.key === key)!;
    const filled = value.trim().length > 0;
    world.push({
      id: nextId(),
      label: definition.name,
      value: filled ? [value] : [definition.examples[0]],
      ai: !filled || draft.source[key] === 'system',
      runs: !!definition.runs,
      accepted: filled && draft.source[key] !== 'system',
      note: !filled ? 'AI 依据现有设定补全，需要你确认' : draft.source[key] === 'system' ? '来自 AI 提议' : '',
    });
  }

  for (const key of LIST_FIELD_KEYS) {
    const definition = FIELD_DEFS.find((field) => field.key === key)!;
    const list = draft.lists[key];
    world.push({
      id: nextId(),
      label: definition.name,
      value: list.length > 0 ? list.map((item) => item.text) : [definition.examples[0]],
      ai: list.length === 0 || list.some((item) => item.ai),
      runs: !!definition.runs,
      accepted: list.length > 0 && list.every((item) => !item.ai),
      note: list.length === 0 ? 'AI 依据现有设定补全，需要你确认' : '',
    });
  }

  const sync = calendar.mode === 'sync';
  time.push({
    id: nextId(),
    label: '纪年与月份',
    value: [
      sync
        ? '沿用现实日历'
        : `${calendar.era}，一年 ${calendar.months.length} 个月共 ${calendar.months.reduce((total, month) => total + month.days, 0)} 天`,
    ],
    ai: false,
    runs: true,
    accepted: true,
  });
  time.push({
    id: nextId(),
    label: '星期',
    value: [sync ? '跟随现实星期' : `每周 ${calendar.week.length} 天：${calendar.week.join('、')}`],
    ai: false,
    runs: false,
    accepted: true,
  });
  time.push({
    id: nextId(),
    label: '特殊日',
    value:
      calendar.specialDays.length > 0
        ? calendar.specialDays.map((day) => `${day.name}｜第 ${day.month + 1} 个月 ${day.day} 日`)
        : ['还没有特殊日'],
    ai: calendar.specialDays.length === 0,
    runs: false,
    accepted: calendar.specialDays.length > 0,
  });
  time.push({
    id: nextId(),
    label: '现实映射与流速',
    value: [
      sync
        ? '与现实同步，流速 ×1'
        : calendar.mode === 'free'
          ? '只在你进入时计时，离开即暂停'
          : `现实今天 = ${calendar.era} ${calendar.year} 年 ${calendar.month + 1} 月 ${calendar.anchor.day} 日；流速 ×${calendar.speed}`,
    ],
    ai: false,
    runs: true,
    accepted: true,
  });

  if (draft.mode === 'world-to-characters') {
    for (const id of draft.selected) {
      const character = draft.candidates.find((item) => item.id === id);
      if (!character) continue;
      cast.push({
        id: nextId(),
        label: character.name,
        value: [
          character.role || '身份未定',
          `外观：${character.look || '—'}`,
          `性格：${character.traits.join('、') || '—'}`,
          `表达方式：${character.voice || '—'}${character.line ? ` ${character.line}` : ''}`,
          `目标：${character.goal || '—'}`,
        ],
        ai: true,
        runs: false,
        accepted: true,
        note: 'AI 提议，你已选入',
      });
    }
  } else {
    for (const seed of draft.seeds.filter((item) => item.name.trim())) {
      cast.push({
        id: nextId(),
        label: seed.name,
        value: [
          seed.role || '身份未定',
          `外观：${seed.look || '—'}`,
          `性格：${seed.traits.join('、') || '—'}`,
          `表达方式：${seed.voice || '—'}${seed.line ? ` ${seed.line}` : ''}`,
          `目标：${seed.goal || '—'}`,
        ],
        ai: false,
        runs: false,
        accepted: true,
        note: '你提供的种子角色',
      });
    }
  }

  for (const seed of draft.seeds) {
    for (const relation of seed.relations) {
      if (!relation.to) continue;
      const target = draft.seeds.find((item) => item.id === relation.to);
      const source = draft.seeds.find((item) => item.id === seed.id);
      if (!target || !source || !source.name.trim()) continue;
      rel.push({
        id: nextId(),
        label: `${source.name} — ${target.name || '未命名'}`,
        value: [relation.label || '有关'],
        ai: false,
        runs: true,
        accepted: false,
      });
    }
  }

  self.push({
    id: nextId(),
    label: '你的身份',
    value: [
      draft.identity.mode === 'later'
        ? '进入后再决定'
        : `${draft.identity.mode === 'outsider' ? '外来者' : draft.identity.mode === 'local' ? '本地人' : draft.identity.name || '自己写'}${
            draft.identity.name ? `，称呼「${draft.identity.name}」` : ''
          }`,
    ],
    ai: false,
    runs: false,
    accepted: true,
    note: draft.identity.mode === 'later' ? '第一次需要你出场时，会出现身份卡' : '',
  });

  const conflicts: ResultConflict[] = [];
  if (hasPlan(draft)) {
    conflicts.push({
      id: 'cf1',
      title: '规则与纪年',
      body: '你写了一条「雨季结束」相关的规则，但日历里还没有哪一天被标成雨季结束。角色提到这一天时，时间线会对不上。',
      options: ['新增一个「雨季结束」的特殊日', '雨季何时结束，由剧情决定'],
      pick: -1,
    });
  }
  if (calendar.mode === 'custom' && calendar.speed > 1) {
    conflicts.push({
      id: 'cf2',
      title: '流速与日常节奏',
      body: `流速 ×${calendar.speed} 时，现实大约 ${Math.round(
        calendar.months.reduce((total, month) => total + month.days, 0) / calendar.speed,
      )} 天就过完世界的一年；你离开一周，世界已经过去 ${7 * calendar.speed} 天。`,
      options: [`保留 ×${calendar.speed}`, '改为 ×1，和现实一样快', `保留 ×${calendar.speed}，但你离开时世界暂停`],
      pick: -1,
    });
  }

  return {
    tab: 'ov',
    view: 'generating',
    progress: 0,
    log: [],
    ready: [],
    items: { world, time, cast, rel, self },
    conflicts,
  };
}

export function stepKeys(mode: WorldGenerationMode): SectionKey[] {
  return mode === 'world-to-characters'
    ? ['world', 'time', 'cast', 'self', 'result']
    : ['seeds', 'world', 'time', 'self', 'result'];
}
