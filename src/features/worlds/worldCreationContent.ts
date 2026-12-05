import type { WorldGenerationMode } from './worldGeneration';

export type SectionKey = 'entry' | 'world' | 'time' | 'cast' | 'seeds' | 'self' | 'result';

/** 世界设定的四个字段：两个文本框 + 两个列表。 */
export type FieldKey = 'bg' | 'guide' | 'era' | 'place';

export type FieldDef = {
  key: FieldKey;
  name: string;
  latin: string;
  kind: 'text' | 'list';
  required?: boolean;
  runs?: boolean;
  question: string;
  use: string;
  placeholder: string;
  examples: string[];
  tips: string[];
};

export const FIELD_DEFS: FieldDef[] = [
  {
    key: 'bg',
    name: '世界观背景',
    latin: 'Premise',
    kind: 'text',
    required: true,
    question: '这个世界从哪里开始？',
    use: '决定地点、氛围，以及每个角色的出发点。',
    placeholder: '一个地方，加上一件和现实不一样的事。',
    examples: ['一座被潮汐重新划分边界的临海城。', '一家只在夜里营业的旧书店。'],
    tips: ['公式：一个地方 + 一件和现实不一样的事', '一句话就够，不必交代来龙去脉'],
  },
  {
    key: 'guide',
    name: '特殊指导',
    latin: 'Directives',
    kind: 'list',
    question: '有什么是 AI 一定要记住的？',
    use: '写进每一轮生成，优先级高于其它设定。',
    placeholder: '添加一条指导，回车确认',
    examples: ['不要出现现代科技', '角色不会主动说出自己的秘密'],
    tips: ['一条只写一件事', '写「要什么 / 不要什么」，比写理由更有用'],
  },
  {
    key: 'era',
    name: '时代信息',
    latin: 'Era',
    kind: 'text',
    question: '它在什么年代？',
    use: '影响用词、器物，以及日历的建议。',
    placeholder: '真实的年代、架空的年代，或者干脆没有年代。',
    examples: ['近未来，城市被海水淹到三楼', '没有年代，人们用「第几个雨季」记年'],
    tips: ['写出一两件那个时代特有的东西，比写年份更有用'],
  },
  {
    key: 'place',
    name: '地点 / 空间',
    latin: 'Places',
    kind: 'list',
    question: '故事会在哪些地方发生？',
    use: '角色会在这些地点之间走动。故事里需要新地点时，AI 可以依据已有设定自行补充。',
    placeholder: '添加一个地点，回车确认',
    examples: ['港区', '潮汐档案馆', '沿海高架'],
    tips: ['3 到 5 个就够，太多会让角色走不过来', '一个公共场所 + 一个私密角落，最容易生出故事'],
  },
];

export const TEXT_KEYS = ['bg', 'era'] as const;
export const LIST_KEYS = ['guide', 'place'] as const;

export type TextKey = (typeof TEXT_KEYS)[number];
export type ListKey = (typeof LIST_KEYS)[number];

export type CharacterDraft = {
  id: string;
  name: string;
  role: string;
  look: string;
  traits: string[];
  voice: string;
  line: string;
  goal: string;
  relations: { to: string; label: string }[];
};

/** 空白角色模板，种子与新建候选共用。 */
export const CHARACTER_DRAFT_PLACEHOLDER: CharacterDraft = {
  id: 'character',
  name: '',
  role: '',
  look: '',
  traits: [],
  voice: '',
  line: '',
  goal: '',
  relations: [],
};

export const TRAITS = ['寡言', '话多', '温和', '固执', '念旧', '精明', '嘴硬', '莽撞', '疏离', '敏感', '守信', '好奇'];

export const VOICES = ['话很短', '絮絮叨叨', '书面腔', '带方言', '爱用比喻', '总在反问'];

export const PREFERENCES = ['慢节奏', '对白多于叙述', '克制的情感', '允许悲剧', '角色会主动联系我', '多些日常'];

export type IdentityMode = 'later' | 'outsider' | 'local' | 'custom';

export const IDENTITY_OPTIONS: { value: IdentityMode; tag: string; name: string; description: string }[] = [
  { value: 'later', tag: '默认', name: '进入后再决定', description: '先旁观。第一次需要你出场时，再填。' },
  { value: 'outsider', tag: '', name: '外来者', description: '刚到这里，谁都不认识你。' },
  { value: 'local', tag: '', name: '本地人', description: '你在这里长大，角色们认得你。' },
  { value: 'custom', tag: '', name: '自己写', description: '用一句话描述你是谁。' },
];

/** 时间流速的可选档位；用户也可以直接填数字。 */
export const SPEEDS = [0.25, 0.5, 1, 2, 4, 7, 12, 24];

export const DEFAULT_MONTHS: { name: string; days: number }[] = [
  { name: '惊雨', days: 36 },
  { name: '梅雨', days: 36 },
  { name: '长潮', days: 37 },
  { name: '溽暑', days: 36 },
  { name: '落鹤', days: 37 },
  { name: '白露', days: 36 },
  { name: '寒汀', days: 36 },
  { name: '雪渡', days: 37 },
  { name: '冬藏', days: 37 },
  { name: '启蛰', days: 37 },
];

export const DEFAULT_WEEK = ['潮日', '汐日', '渡日', '鹤日', '灯日', '歇日'];

export const DEFAULT_SPECIAL_DAYS = [
  { name: '开渡节', month: 0, day: 1 },
  { name: '落鹤日', month: 4, day: 1 },
  { name: '灯夜', month: 6, day: 15 },
];

export const GREGORIAN_MONTHS = [
  { name: '一月', days: 31 },
  { name: '二月', days: 28 },
  { name: '三月', days: 31 },
  { name: '四月', days: 30 },
  { name: '五月', days: 31 },
  { name: '六月', days: 30 },
  { name: '七月', days: 31 },
  { name: '八月', days: 31 },
  { name: '九月', days: 30 },
  { name: '十月', days: 31 },
  { name: '十一月', days: 30 },
  { name: '十二月', days: 31 },
];

export const GREGORIAN_WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/** 世界创建的步骤流：两个方向从第二步起就不同。 */
export function flowFor(mode: WorldGenerationMode): SectionKey[] {
  return mode === 'world-to-characters'
    ? ['world', 'time', 'cast', 'self', 'result']
    : ['seeds', 'world', 'time', 'self', 'result'];
}

export const SECTION_META: Record<SectionKey, { rail: string; name: string; latin: string; optional?: string }> = {
  entry: { rail: '起点', name: '新的世界', latin: 'A New World' },
  world: { rail: '世界', name: '世界设定', latin: 'The Setting' },
  time: { rail: '时间', name: '世界时间', latin: 'The Calendar' },
  cast: { rail: '角色', name: '角色候选', latin: 'The Cast' },
  seeds: { rail: '种子', name: '种子角色', latin: 'The Seeds' },
  self: { rail: '身份', name: '你的身份', latin: 'Who You Are', optional: '可稍后' },
  result: { rail: '生成', name: '生成预览', latin: 'The Proof' },
};

/** 每一步要做什么、用户要提供什么、AI 会生成什么。两个方向的措辞不同。 */
export function briefFor(
  section: SectionKey,
  mode: WorldGenerationMode,
): { task: string; note: string; state: string; need: string[]; ai: string[] } {
  const worldFirst = mode === 'world-to-characters';
  switch (section) {
    case 'entry':
      return {
        task: '选一个起点',
        note: worldFirst
          ? '先写世界，AI 再提出住在这里的人。'
          : '先放入角色，世界会从他们之间的关系里长出来。',
        state: '待选择',
        need: ['一个方向', '之后随时可以换'],
        ai: [worldFirst ? '世界补全后提出候选角色' : '从角色推断出整个世界', ''],
      };
    case 'world':
      return worldFirst
        ? {
            task: '写一句背景，或逐项决定 AI 的提议',
            note: 'AI 提议要你点「采用」才会写进世界。',
            state: '可继续',
            need: ['至少一句背景', '其余三项都可以空着'],
            ai: ['补全空着的项', '提议特殊指导与地点，等你确认'],
          }
        : {
            task: '检查 AI 从种子角色推断出的世界',
            note: 'AI 已经按你的种子角色提出了每一项，采用或改写都行。',
            state: '可继续',
            need: ['可以什么都不写'],
            ai: ['从种子角色推断四项设定', '每一项都等你采用或改写'],
          };
    case 'time':
      return {
        task: '设定这个世界的时间引擎',
        note: '纪年、月份、特殊日和流速都由你决定，也可以直接沿用现实日历。',
        state: '可继续',
        need: ['想用的纪年与月份', '或者直接沿用现实日历'],
        ai: ['日历命名与特殊日', '默认流速与闰期'],
      };
    case 'cast':
      return {
        task: '选择、编辑或换掉候选角色',
        note: '候选是按你写下的内容推出来的草稿，选入之后才算正式加入。',
        state: '可继续',
        need: ['挑选、编辑或换掉候选', '也可以自己加一位'],
        ai: ['依据你的世界补全角色资料', '提出角色之间的关系'],
      };
    case 'seeds':
      return {
        task: '放进一位或几位角色',
        note: '只填姓名也能继续，空着的资料由 AI 结合其他种子补全。',
        state: '可继续',
        need: ['至少一位角色的姓名', '其余资料都可以留空'],
        ai: ['补全空着的资料', '从角色之间长出世界'],
      };
    case 'self':
      return {
        task: '决定你是谁，或者先跳过',
        note: '身份留空时，第一次需要你出场的地方会再问你一次。',
        state: '可跳过',
        need: ['你是谁——或者先跳过'],
        ai: ['身份未定时，第一次需要你出场再问你', ''],
      };
    default:
      return {
        task: '逐项确认，然后进入世界',
        note: '标着「影响运行」的设定会改变对话走向，进入前需要确认。',
        state: '待确认',
        need: ['逐项确认，或返回改输入'],
        ai: ['标出补全的内容', '找出彼此冲突的设定'],
      };
  }
}
