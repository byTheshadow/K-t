import type { DraftSource, WorldGenerationMode } from './worldGeneration';
import {
  CHARACTER_DRAFT_PLACEHOLDER,
  type CharacterDraft,
  type FieldKey,
  type IdentityMode,
  type ListKey,
  type SectionKey,
  type TextKey,
} from './worldCreationContent';
import { DEFAULT_MONTHS, DEFAULT_SPECIAL_DAYS, DEFAULT_WEEK, FIELD_DEFS } from './worldCreationContent';
import type { CalendarDraft } from './worldCalendar';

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

export type ListItem = { id: string; text: string; ai: boolean };

export type Draft = {
  mode: WorldGenerationMode;
  step: number;
  reach: number;
  seed: string;
  text: Record<TextKey, string>;
  lists: Record<ListKey, ListItem[]>;
  source: Record<FieldKey, DraftSource>;
  proposals: Partial<Record<FieldKey, number>>;
  autoProposedWorld: boolean;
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

export function createDraft(): Draft {
  return {
    mode: 'characters-to-world',
    step: -1,
    reach: 0,
    seed: '',
    text: { bg: '', era: '' },
    lists: { guide: [], place: [] },
    source: { bg: 'user', guide: 'user', era: 'user', place: 'user' },
    proposals: {},
    autoProposedWorld: false,
    calendar: {
      mode: 'custom',
      era: '雨历',
      year: 47,
      origin: '',
      months: DEFAULT_MONTHS.map((month) => ({ ...month })),
      week: [...DEFAULT_WEEK],
      specialDays: DEFAULT_SPECIAL_DAYS.map((day) => ({ ...day })),
      leap: { on: true, every: 4, days: 15, name: '空月' },
      speed: 2,
      pause: false,
      anchor: { month: 1, day: 9 },
    },
    candidates: [],
    selected: [],
    seeds: [{ ...CHARACTER_DRAFT_PLACEHOLDER, id: 'seed-1', name: '' }],
    seedIndex: 0,
    identity: { mode: 'later', name: '', note: '', knows: [] },
    preferences: [],
    taboo: [],
    worldName: DEFAULT_WORLD_NAME,
    result: null,
  };
}

export function fieldLabel(key: FieldKey): string {
  return FIELD_DEFS.find((field) => field.key === key)?.name ?? key;
}

/** 这个世界填了几项（共四项）。 */
export function filledCount(draft: Draft): number {
  let count = 0;
  if (draft.text.bg.trim()) count += 1;
  if (draft.text.era.trim()) count += 1;
  if (draft.lists.guide.length) count += 1;
  if (draft.lists.place.length) count += 1;
  return count;
}

function listText(draft: Draft, key: ListKey): string[] {
  return draft.lists[key].map((item) => item.text);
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

  for (const definition of FIELD_DEFS) {
    const key = definition.key;
    if (definition.kind === 'list') {
      const list = draft.lists[key as ListKey];
      world.push({
        id: nextId(),
        label: definition.name,
        value: list.length > 0 ? list.map((item) => item.text) : [definition.examples[0]],
        ai: list.length === 0 || list.some((item) => item.ai),
        runs: true,
        accepted: list.length > 0 && list.every((item) => !item.ai),
        note: list.length === 0 ? 'AI 依据现有设定补全，需要你确认' : '',
      });
    } else {
      const value = draft.text[key as TextKey];
      const filled = value.trim().length > 0;
      world.push({
        id: nextId(),
        label: definition.name,
        value: [filled ? value : definition.examples[0]],
        ai: !filled || draft.source[key] === 'system',
        runs: definition.required === true,
        accepted: filled && draft.source[key] !== 'system',
        note: !filled ? 'AI 依据现有设定补全，需要你确认' : draft.source[key] === 'system' ? '来自 AI 提议' : '',
      });
    }
  }

  const sync = calendar.mode === 'sync';
  const yearDays = calendar.months.reduce((total, month) => total + month.days, 0);
  time.push({
    id: nextId(),
    label: '纪年与月份',
    value: [sync ? '沿用现实日历' : `${calendar.era}，一年 ${calendar.months.length} 个月共 ${yearDays} 天`],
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
          : `现实今天 = ${calendar.era} ${calendar.year} 年 ${calendar.anchor.month + 1} 月 ${calendar.anchor.day} 日；流速 ×${calendar.speed}${calendar.pause ? '，离开时暂停' : ''}`,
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
          character.role || '身份待补全',
          `外观：${character.look || '待补全'}`,
          `性格：${character.traits.join('、') || '待补全'}`,
          `表达方式：${character.voice || '待补全'}${character.line ? ` ${character.line}` : ''}`,
          `目标：${character.goal || '待补全'}`,
        ],
        ai: true,
        runs: false,
        accepted: true,
        note: '按你写下的世界推出，仍需 AI 补全细节',
      });
    }
  } else {
    for (const seed of draft.seeds.filter((item) => item.name.trim())) {
      cast.push({
        id: nextId(),
        label: seed.name,
        value: [
          seed.role || '身份未定',
          `外观：${seed.look || '待补全'}`,
          `性格：${seed.traits.join('、') || '待补全'}`,
          `表达方式：${seed.voice || '待补全'}${seed.line ? ` ${seed.line}` : ''}`,
          `目标：${seed.goal || '待补全'}`,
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

  if (draft.mode === 'world-to-characters') {
    for (const character of draft.candidates) {
      if (!draft.selected.includes(character.id)) continue;
      for (const relation of character.relations) {
        if (!draft.selected.includes(relation.to)) continue;
        const target = draft.candidates.find((item) => item.id === relation.to);
        if (!target) continue;
        rel.push({
          id: nextId(),
          label: `${character.name} — ${target.name}`,
          value: [relation.label || '有关'],
          ai: false,
          runs: true,
          accepted: false,
        });
      }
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
  if (draft.text.bg.trim().length === 0) {
    conflicts.push({
      id: 'cf0',
      title: '还没有世界背景',
      body: '背景是必填项：没有它，地点、时代和角色都没有可以依附的地面。可以先用 AI 的提议。',
      options: ['采用 AI 提议的背景', '回去自己写一句'],
      pick: -1,
    });
  }
  if (draft.lists.place.length === 0) {
    conflicts.push({
      id: 'cf1',
      title: '还没有任何地点',
      body: '正文里一旦需要场景，AI 就只能现场编一个。建议至少给一个公共场所和一个私密角落。',
      options: ['采用 AI 提议的地点', '让 AI 在故事里按需生成'],
      pick: -1,
    });
  }
  if (calendar.mode === 'custom' && calendar.speed > 1) {
    conflicts.push({
      id: 'cf2',
      title: '流速与日常节奏',
      body: `流速 ×${calendar.speed} 时，现实大约 ${Math.round(yearDays / calendar.speed)} 天就过完世界的一年；你离开一周，世界已经过去 ${7 * calendar.speed} 天。`,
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

export { listText };
