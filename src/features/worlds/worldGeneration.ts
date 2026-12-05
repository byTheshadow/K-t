/**
 * World-generation content contract.
 *
 * This module deliberately does not own UI flow or persistence. A generation
 * request produces a draft; callers must let the user review it before using
 * createWorld to persist a formal world.
 */

export type WorldGenerationMode = 'characters-to-world' | 'world-to-characters';
export type DraftSource = 'user' | 'system' | 'edited';
export type DraftStatus = 'draft' | 'confirmed' | 'discarded';
export type WorldDraftSection =
  | 'world'
  | 'characters'
  | 'calendar'
  | 'identity'
  | 'visual';

export type SourcedValue<T> = {
  value: T;
  source: DraftSource;
  note?: string;
};

export type CharacterSeed = {
  id: string;
  name?: string;
  address?: string;
  visualImpression?: string;
  personality?: string;
  values?: string;
  speechStyle?: string;
  goals?: string;
  situation?: string;
  relationships?: string;
  storyHooks?: string;
  boundaries?: string;
};

export type WorldSeed = {
  premise?: string;
  background?: string;
  era?: string;
  locations?: string;
  atmosphere?: string;
  rules?: string;
  storyHooks?: string;
  timePreference?: string;
  boundaries?: string;
};

export type WorldDraft = {
  id: string;
  mode: WorldGenerationMode;
  status: DraftStatus;
  generatedAt: number;
  updatedAt: number;
  revision: number;
  seed: {
    world?: WorldSeed;
    characters?: CharacterSeed[];
  };
  world: {
    name: SourcedValue<string>;
    summary: SourcedValue<string>;
    background: SourcedValue<string>;
    era: SourcedValue<string>;
    setting: SourcedValue<string>;
    rules: SourcedValue<string[]>;
    locations: SourcedValue<string[]>;
    organizations: SourcedValue<string[]>;
    events: SourcedValue<string[]>;
    relationshipPremise: SourcedValue<string>;
  };
  calendar: {
    summary: SourcedValue<string>;
    customCalendarSuggested: SourcedValue<boolean>;
    details?: SourcedValue<{
      eraName: string;
      months: Array<{ name: string; dayCount: number }>;
      weekdays: string[];
      specialDays: string[];
      timeFlow: string;
    }>;
  };
  characters: Array<{
    id: string;
    status: 'candidate' | 'selected' | 'discarded';
    name: SourcedValue<string>;
    profile: SourcedValue<string>;
    speechStyle: SourcedValue<string>;
    goals: SourcedValue<string[]>;
    situation: SourcedValue<string>;
    worldConnection: SourcedValue<string>;
    relationships: SourcedValue<string[]>;
    seedId?: string;
  }>;
  identity?: {
    name: SourcedValue<string>;
    profile: SourcedValue<string>;
  };
  visual: {
    atmosphere: SourcedValue<string>;
    palette: SourcedValue<string[]>;
    motifs: SourcedValue<string[]>;
    shapeHint: SourcedValue<string>;
  };
};

export type WorldGenerationRequest = {
  mode: WorldGenerationMode;
  worldSeed?: WorldSeed;
  characterSeeds?: CharacterSeed[];
  existingDraft?: WorldDraft;
  regenerateSections?: WorldDraftSection[];
};

/**
 * Shared, world-scoped material available to later AI turns.
 *
 * This intentionally excludes identity, characters, memories, world books and
 * knowledge entries. Those are assembled by the later context layer with the
 * active character/session scope.
 */
export type WorldContext = {
  worldId: string;
  name: string;
  summary: string;
  background: string;
  era: string;
  setting: string;
  rules: string[];
  locations: string[];
  organizations: string[];
  events: string[];
  relationshipPremise: string;
  calendar: {
    summary: string;
    customCalendarSuggested: boolean;
    details?: {
      eraName: string;
      months: Array<{ name: string; dayCount: number }>;
      weekdays: string[];
      specialDays: string[];
      timeFlow: string;
    };
  };
};

function valueOf<T>(field: SourcedValue<T>): T {
  return field.value;
}

/** Convert a reviewed draft into the shared context consumed by AI services. */
export function toWorldContext(worldId: string, draft: WorldDraft): WorldContext {
  return {
    worldId,
    name: valueOf(draft.world.name),
    summary: valueOf(draft.world.summary),
    background: valueOf(draft.world.background),
    era: valueOf(draft.world.era),
    setting: valueOf(draft.world.setting),
    rules: valueOf(draft.world.rules),
    locations: valueOf(draft.world.locations),
    organizations: valueOf(draft.world.organizations),
    events: valueOf(draft.world.events),
    relationshipPremise: valueOf(draft.world.relationshipPremise),
    calendar: {
      summary: valueOf(draft.calendar.summary),
      customCalendarSuggested: valueOf(draft.calendar.customCalendarSuggested),
      details: draft.calendar.details ? valueOf(draft.calendar.details) : undefined,
    },
  };
}

/**
 * Render only shared world material for a later provider request. The caller
 * must append the active character/session context separately.
 */
export function buildWorldContextPromptBlock(context: WorldContext): string {
  return [
    `世界背景（worldId: ${context.worldId}）`,
    `名称：${context.name}`,
    `概述：${context.summary}`,
    `背景：${context.background}`,
    `时代：${context.era}`,
    `环境与空间：${context.setting}`,
    `世界规则：${context.rules.join('；') || '暂无已确认规则'}`,
    `重要地点：${context.locations.join('；') || '暂无已确认地点'}`,
    `组织与势力：${context.organizations.join('；') || '暂无已确认组织'}`,
    `事件线索：${context.events.join('；') || '暂无已确认事件'}`,
    `关系情境：${context.relationshipPremise}`,
    `时间设定：${context.calendar.summary}`,
    context.calendar.details
      ? `日历细节：纪年 ${context.calendar.details.eraName}；月份 ${context.calendar.details.months.map((month) => `${month.name}(${month.dayCount}日)`).join('、')}；星期 ${context.calendar.details.weekdays.join('、')}；特殊日 ${context.calendar.details.specialDays.join('、') || '无'}；流速 ${context.calendar.details.timeFlow}`
      : '',
    '以上是当前世界的共享背景，不代表当前角色全部知情；角色可知范围仍由角色资料、记忆、世界书和知识库分别决定。',
  ].filter(Boolean).join('\n');
}

export const WORLD_DRAFT_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['world', 'calendar', 'characters', 'visual'],
  properties: {
    world: { type: 'object' },
    calendar: { type: 'object' },
    characters: { type: 'array' },
    visual: { type: 'object' },
  },
} as const;

const MODE_INSTRUCTIONS: Record<WorldGenerationMode, string> = {
  'characters-to-world':
    '根据一个或多个角色种子生成共同生活情境。优先保护用户给出的角色事实，不替用户改写核心身份。',
  'world-to-characters':
    '根据世界种子提出多个可选角色。角色只能作为候选，不能默认正式加入世界。',
};

export function buildWorldGenerationPrompt(request: WorldGenerationRequest): string {
  const sections = request.regenerateSections?.length
    ? `本次只重新生成这些区块：${request.regenerateSections.join('、')}。其他区块必须原样保留。`
    : '这是首次生成，请补全缺失内容，但不要覆盖用户明确提供的内容。';

  return [
    '你是 K(−t) 的世界生成器。请输出符合给定 JSON Schema 的单个 JSON 对象，不要输出 Markdown、解释或额外字段。',
    `生成方向：${request.mode}。`,
    MODE_INSTRUCTIONS[request.mode],
    sections,
    '所有生成内容都必须适合被用户逐项编辑。将每个字段包装为 { value, source, note? }。source 只能是 user、system 或 edited：用户输入原样保留为 user，系统补全为 system，基于既有草案修改的内容为 edited。',
    '世界设定是世界共享背景；不要把角色私有记忆、角色世界书或角色知识库写入世界字段，也不要让一个角色自动知道另一个角色的私有资料。',
    '如果时间规则不明确，提出候选方案并标记为 system；不要把自定义世界时间强行变成现实公历字段。',
    '若生成角色，至少提出 2 个候选角色；每个候选角色都必须包含与世界规则的联系、目标、处境和初始关系，并标记为 candidate。',
    '避免绝对化地替用户确定敏感边界、现实身份或不可逆剧情；未知内容留空或提出温和候选。',
    `用户输入与既有草案：${JSON.stringify({ mode: request.mode, worldSeed: request.worldSeed, characterSeeds: request.characterSeeds, existingDraft: request.existingDraft })}`,
  ].join('\n\n');
}

