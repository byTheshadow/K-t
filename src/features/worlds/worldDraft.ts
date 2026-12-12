import type { DraftSource, WorldGenerationMode } from './worldGeneration';
import {
  blankCharacter,
  DEFAULT_MONTHS,
  DEFAULT_WEEK,
  FIELD_DEFS,
  type CharacterDraft,
  type FieldKey,
  type IdentityMode,
  type ListKey,
  type SectionKey,
  type TextKey,
} from './worldCreationContent';
import { formatEraYear, type CalendarDraft } from './worldCalendar';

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

/** 一条规则世界书：仅在对话命中关键词时进入上下文。 */
export type LoreEntry = { id: string; keys: string[]; content: string; ai: boolean };

export type Draft = {
  mode: WorldGenerationMode;
  step: number;
  reach: number;
  seed: string;
  text: Record<TextKey, string>;
  lists: Record<ListKey, ListItem[]>;
  lore: LoreEntry[];
  source: Record<FieldKey, DraftSource>;
  calendar: CalendarDraft;
  candidates: CharacterDraft[];
  selected: string[];
  seeds: CharacterDraft[];
  seedIndex: number;
  identity: IdentityDraft;
  worldName: string;
  result: ResultDraft | null;
};

export type Patch = (updater: (draft: Draft) => Draft) => void;

export const DEFAULT_WORLD_NAME = '';

export function createDraft(): Draft {
  return {
    mode: 'world-to-characters',
    step: -1,
    reach: 0,
    seed: '',
    text: { bg: '', era: '' },
    lists: { place: [] },
    lore: [],
    source: { bg: 'user', guide: 'user', era: 'user', place: 'user' },
    calendar: {
      mode: 'sync',
      face: 'gregorian',
      era: '',
      year: 1,
      origin: '',
      months: DEFAULT_MONTHS.map((month) => ({ ...month })),
      week: [...DEFAULT_WEEK],
      specialDays: [],
      leap: { on: false, every: 4, days: 1, name: '' },
      speed: 1,
      pause: false,
      anchor: { month: 0, day: 1 },
    },
    candidates: [],
    selected: [],
    seeds: [blankCharacter('seed-1')],
    seedIndex: 0,
    identity: { mode: 'later', name: '', note: '', knows: [] },
    worldName: DEFAULT_WORLD_NAME,
    result: null,
  };
}

export function fieldLabel(key: FieldKey): string {
  return FIELD_DEFS.find((field) => field.key === key)?.name ?? key;
}

/** 世界设定 4 项里已填写的数量。 */
export function filledCount(draft: Draft): number {
  let count = 0;
  if (draft.text.bg.trim()) count += 1;
  if (draft.lore.some((entry) => entry.content.trim())) count += 1;
  if (draft.text.era.trim()) count += 1;
  if (draft.lists.place.length > 0) count += 1;
  return count;
}

export function listText(draft: Draft, key: ListKey): string[] {
  return draft.lists[key].map((item) => item.text);
}

function summarizeCharacter(character: CharacterDraft): string[] {
  const lines: string[] = [];
  if (character.appearance.trim()) lines.push(`外貌词：${character.appearance.trim()}`);
  if (character.background.trim()) lines.push(`身份背景：${character.background.trim()}`);
  if (character.notes.trim()) lines.push(`其他补充：${character.notes.trim()}`);
  if (character.portraitUrl) lines.push('已添加本地头像预览');
  return lines.length > 0 ? lines : ['仅填写了姓名，其余资料留空'];
}

/** 组装草案预览：把各项拆成可逐条确认的条目，并检查可能影响运行的项。 */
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
    if (definition.kind === 'lore') {
      const valid = draft.lore.filter((entry) => entry.content.trim());
      const hasAi = valid.some((entry) => entry.ai);
      world.push({
        id: nextId(),
        label: definition.name,
        value:
          valid.length > 0
            ? valid.map((entry) => `${entry.keys.join('、') || '未设关键词'}：${entry.content.trim()}`)
            : ['未填写'],
        ai: hasAi,
        runs: valid.length > 0,
        accepted: !hasAi,
        note: valid.length > 0 ? '按关键词命中注入上下文，不全量注入' : '选填，可留空',
      });
    } else if (definition.kind === 'list') {
      const list = draft.lists[key as ListKey];
      const hasAi = list.some((item) => item.ai);
      world.push({
        id: nextId(),
        label: definition.name,
        value: list.length > 0 ? list.map((item) => item.text) : ['未填写'],
        ai: hasAi,
        runs: false,
        accepted: !hasAi,
        note: list.length === 0 ? '选填，可留空' : hasAi ? '来自 API 生成，可继续编辑' : '',
      });
    } else {
      const value = draft.text[key as TextKey];
      const filled = value.trim().length > 0;
      const isAi = filled && draft.source[key] === 'system';
      world.push({
        id: nextId(),
        label: definition.name,
        value: [filled ? value.trim() : '未填写'],
        ai: isAi,
        runs: definition.required === true,
        accepted: !isAi,
        note: !filled
          ? definition.required
            ? '世界观背景仍为空'
            : '选填，可留空'
          : isAi
            ? '来自 API 生成，可二次修改'
            : draft.source[key] === 'edited'
              ? '已手动修改'
              : '',
      });
    }
  }

  const sync = calendar.mode === 'sync';
  const yearDays = calendar.months.reduce((total, month) => total + month.days, 0);
  const eraTitle = calendar.era.trim() || '自定义纪年';
  const faceLabel =
    calendar.face === 'guofeng' ? '古风写法' : calendar.face === 'xihuan' ? '西幻写法' : calendar.face === 'custom' ? '自拟写法' : '公历写法';

  time.push({
    id: nextId(),
    label: '纪年与月份',
    value: [sync ? `与现实日历同步 · ${faceLabel}` : `${faceLabel} · ${eraTitle}，一年 ${calendar.months.length} 个月共 ${yearDays} 天`],
    ai: false,
    runs: true,
    accepted: true,
  });
  time.push({
    id: nextId(),
    label: '星期结构',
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
        ? calendar.specialDays.map((day) => `${day.name || '未命名特殊日'}｜第 ${day.month + 1} 个月 ${day.day} 日`)
        : ['未设置'],
    ai: false,
    runs: false,
    accepted: true,
  });
  time.push({
    id: nextId(),
    label: '现实映射与流速',
    value: [
      sync
        ? '与现实同步，流速 ×1'
        : calendar.mode === 'free'
          ? '仅在进入世界时计时，离开即暂停'
          : `现实今天对应 ${formatEraYear(calendar.era, calendar.year, calendar.face)}；流速 ×${calendar.face === 'custom' ? calendar.speed : 1}${calendar.face === 'custom' && calendar.speed !== 1 ? '' : '，与地球相同'}${calendar.pause ? '，离开时暂停' : ''}`,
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
        label: character.name || '未命名角色',
        value: summarizeCharacter(character),
        ai: true,
        runs: false,
        accepted: true,
        note: '当前为本地候选草案，可在确认前继续编辑',
      });
    }
  } else {
    for (const seed of draft.seeds.filter((item) => item.name.trim())) {
      cast.push({
        id: nextId(),
        label: seed.name.trim(),
        value: summarizeCharacter(seed),
        ai: false,
        runs: false,
        accepted: true,
        note: '用户填写的种子角色',
      });
    }
  }

  for (const seed of draft.seeds) {
    for (const relation of seed.relations) {
      if (!relation.to) continue;
      const target = draft.seeds.find((item) => item.id === relation.to);
      if (!target || !seed.name.trim()) continue;
      rel.push({
        id: nextId(),
        label: `${seed.name.trim()} — ${target.name.trim() || '未命名'}`,
        value: [relation.label.trim() || '已建立关联'],
        ai: false,
        runs: false,
        accepted: true,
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
          label: `${character.name || '未命名'} — ${target.name || '未命名'}`,
          value: [relation.label.trim() || '已建立关联'],
          ai: false,
          runs: false,
          accepted: true,
        });
      }
    }
  }

  self.push({
    id: nextId(),
    label: '你的世界身份',
    value: [
      draft.identity.mode === 'later'
        ? '进入后再决定'
        : `${
            draft.identity.mode === 'outsider'
              ? '外来者'
              : draft.identity.mode === 'local'
                ? '本地人'
                : '自定义身份'
          }${draft.identity.name.trim() ? `，称呼「${draft.identity.name.trim()}」` : ''}${
            draft.identity.note.trim() ? `（${draft.identity.note.trim()}）` : ''
          }`,
    ],
    ai: false,
    runs: false,
    accepted: true,
    note: draft.identity.mode === 'later' ? '进入世界后再补充，不阻塞当前创建' : '',
  });

  const conflicts: ResultConflict[] = [];
  if (draft.text.bg.trim().length === 0) {
    conflicts.push({
      id: 'cf-bg',
      title: '故事的世界观背景仍为空',
      body: '当前尚未填写世界观背景。建议返回世界设定步骤补充，或在角色生成世界模式下调用 API 生成。',
      options: ['稍后返回世界设定补充', '先仅保留当前空白草案预览'],
      pick: -1,
    });
  }
  if (calendar.mode === 'custom' && calendar.speed > 1 && yearDays > 0) {
    conflicts.push({
      id: 'cf-speed',
      title: '时间流速高于现实',
      body: `当前流速为 ×${calendar.speed}：现实约 ${Math.max(1, Math.round(yearDays / calendar.speed))} 天对应世界一年；离开 7 天时，世界将经过 ${Math.round(7 * calendar.speed)} 天。`,
      options: [`保留流速 ×${calendar.speed}`, '调整说明：之后改回 ×1', '保持当前流速并在离开时暂停'],
      pick: -1,
    });
  }

  return {
    tab: 'ov',
    view: 'preview',
    progress: 100,
    log: [],
    ready: ['ov', 'world', 'time', 'cast', 'rel', 'self', 'cf'],
    items: { world, time, cast, rel, self },
    conflicts,
  };
}

export function stepKeys(mode: WorldGenerationMode): SectionKey[] {
  return mode === 'world-to-characters'
    ? ['world', 'time', 'cast', 'self', 'result']
    : ['seeds', 'world', 'time', 'self', 'result'];
}
