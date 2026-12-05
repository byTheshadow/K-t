import type { WorldGenerationMode } from './worldGeneration';

export type SectionKey = 'entry' | 'world' | 'time' | 'cast' | 'seeds' | 'self' | 'result';

export type FieldKey = 'bg' | 'era' | 'place' | 'mood' | 'rules' | 'hooks';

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
    name: '背景',
    latin: 'Premise',
    kind: 'text',
    required: true,
    question: '这个世界从哪里开始？',
    use: '决定地点、氛围，以及每个角色的出发点。',
    placeholder: '一个地方，加上一件不寻常的事。',
    examples: [
      '雨季的渡口，人们把说不出口的话折成纸鹤，寄往对岸。',
      '一家只在夜里营业的旧书店，书会挑选自己的读者。',
      '海底城市里最后一个还在送信的邮差。',
    ],
    tips: ['公式：一个地方 + 一件和现实不一样的事', '一句话就够，不必交代来龙去脉'],
  },
  {
    key: 'era',
    name: '时代',
    latin: 'Era',
    kind: 'text',
    question: '它在什么年代？',
    use: '影响用词、器物，以及日历的建议。',
    placeholder: '真实的年代、架空的年代，或者干脆没有年代。',
    examples: ['架空的民国末年，电报刚通到镇上', '近未来，城市被海水淹到三楼', '没有年代，人们用「第几个雨季」记年'],
    tips: ['写出一两件那个年代特有的东西，比写年份更有用'],
  },
  {
    key: 'place',
    name: '地点',
    latin: 'Places',
    kind: 'list',
    question: '故事会在哪些地方发生？',
    use: '角色会在它们之间走动，故事也就有了舞台。',
    placeholder: '添加一个地点，回车确认',
    examples: ['渡口', '镇邮局', '对岸的灯塔', '半间茶馆', '旧码头仓库'],
    tips: ['3 到 5 个就够，太多会让角色走不过来', '一个公共场所 + 一个私密角落，最容易生出故事'],
  },
  {
    key: 'mood',
    name: '氛围',
    latin: 'Mood',
    kind: 'text',
    question: '读起来是什么感觉？',
    use: '决定叙述的节奏、描写的密度和对白的温度。',
    placeholder: '天气、声音、节奏，三个词也可以。',
    examples: ['潮湿、安静、克制', '明亮、嘈杂、热闹', '冷，慢，像一张旧照片'],
    tips: ['用感官词，少用「好看」「有意思」这类评价词'],
  },
  {
    key: 'rules',
    name: '运行规则',
    latin: 'Rules',
    kind: 'list',
    runs: true,
    question: '这里和现实有什么不一样？',
    use: '每条规则贯穿整个世界，角色在对话里会一直遵守。',
    placeholder: '添加一条规则，回车确认',
    examples: ['纸鹤只在下雨时能飞', '写着真名的信一定会被收到', '对岸的人从不过江'],
    tips: ['一条规则只写一件事', '写「会发生什么」，比写「为什么」更好用'],
  },
  {
    key: 'hooks',
    name: '故事线索',
    latin: 'Threads',
    kind: 'list',
    question: '有什么事还没有解开？',
    use: '角色会围绕它们行动、隐瞒或追问，故事从这里开始走。',
    placeholder: '添加一条线索，回车确认',
    examples: ['一封没写收信人的信', '灯塔每晚多亮一盏灯', '茶馆的账本被撕掉了一页'],
    tips: ['只写谜面，不写谜底，让角色去发现'],
  },
];

/** AI 提议：每一档是可轮换的候选。text 型字段是单句，list 型字段是字符串数组。 */
export const PROPOSALS: Record<FieldKey, (string | string[])[]> = {
  bg: [
    '一座被雨季包围的水镇。邮局只收一种信：折成纸鹤、写着真名的信。',
    '雨季的渡口。镇上的人把说不出口的话折成纸鹤，雨天放飞，纸鹤会飞向对岸那个该收到它的人。',
  ],
  era: ['架空的民国末年。电报刚通到镇上，旧式邮路还在用。', '没有确切年代。人们用「第几个雨季」来记年。'],
  place: [
    ['渡口与雨棚', '镇邮局', '对岸的灯塔', '半间茶馆'],
    ['旧码头仓库', '电报房', '江心的沙洲'],
  ],
  mood: ['潮湿、安静、克制。很多话只说一半，剩下的由雨声说完。', '慢。像一封迟到的信，读起来有水渍。'],
  rules: [
    ['纸鹤只在下雨时能飞', '写着真名的纸鹤，一定会被对岸收到', '雨季结束那天，没寄出的纸鹤会全部落水'],
    ['对岸的人从不过江', '电报只能在夜里发出'],
  ],
  hooks: [
    ['一只三十年前的纸鹤重新飞回了渡口', '邮差的哥哥在上一个雨季失踪，最后一封信没写收信人'],
    ['灯塔每晚多亮一盏灯', '茶馆的账本被撕掉了一页'],
  ],
};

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

export const CHARACTER_POOL: CharacterDraft[] = [
  {
    id: 'c1',
    name: '沈砚',
    role: '邮差',
    look: '旧邮差制服，伞骨断了一根也不换。',
    traits: ['寡言', '守信', '固执'],
    voice: '话很短',
    line: '“雨停之前，你的信我一定送到。”',
    goal: '找到哥哥最后那封信的收件人。',
    relations: [],
  },
  {
    id: 'c2',
    name: '阿禾',
    role: '茶馆老板娘',
    look: '短发，围裙上总沾着茶渍。',
    traits: ['精明', '念旧', '嘴硬'],
    voice: '带方言',
    line: '“没人认领的纸鹤，都在我这儿晾着。”',
    goal: '等一个三十年没回来的人。',
    relations: [],
  },
  {
    id: 'c3',
    name: '林栖',
    role: '灯塔看守',
    look: '高个子，袖口磨白，身上有煤油味。',
    traits: ['温和', '孤僻', '记性好'],
    voice: '爱用比喻',
    line: '“对岸的灯，是替回不来的人点的。”',
    goal: '弄清每晚多出来的那盏灯是谁点的。',
    relations: [],
  },
  {
    id: 'c4',
    name: '陆迟',
    role: '电报员',
    look: '戴耳机，手指总在桌上敲点划。',
    traits: ['敏感', '话多', '好奇'],
    voice: '絮絮叨叨',
    line: '“滴，滴滴——这一句我翻不出来。”',
    goal: '破译一段每晚准时到来的电码。',
    relations: [],
  },
  {
    id: 'c5',
    name: '周婆',
    role: '折鹤人',
    look: '眼睛不好，手却极稳。',
    traits: ['慈祥', '迷信', '藏着事'],
    voice: '总在反问',
    line: '“折鹤要压三道痕，少一道就飞不到。”',
    goal: '在雨季结束前折完最后一只鹤。',
    relations: [],
  },
  {
    id: 'c6',
    name: '温衡',
    role: '外乡画师',
    look: '背着画箱，鞋上是别处的泥。',
    traits: ['疏离', '敏锐', '温柔'],
    voice: '书面腔',
    line: '“请原谅，我只是路过。”',
    goal: '找到画里那个站在渡口的人。',
    relations: [],
  },
];

export const CHARACTER_EDGES: [string, string, string][] = [
  ['c1', 'c2', '欠她一个人情'],
  ['c1', 'c3', '欠一封信'],
  ['c1', 'c4', '同事'],
  ['c1', 'c5', '跟她学折鹤'],
  ['c2', 'c5', '老友'],
  ['c3', 'c6', '同乡'],
  ['c4', 'c6', '暗中通信'],
  ['c5', 'c6', '邻居'],
];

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

export const SPEEDS = [0.5, 1, 2, 4, 7, 12, 24];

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

/** 世界创建的步骤流：两个方向不同，其余一致。 */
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

/** 当前步骤要做什么、需要用户提供什么、AI 会生成什么。 */
export function briefFor(
  section: SectionKey,
  mode: WorldGenerationMode,
): { task: string; note: string; state: string; need: string[]; ai: string[] } {
  switch (section) {
    case 'entry':
      return {
        task: '选一个起点',
        note: '先有世界，还是先有人？两边最后都会得到完整的世界。',
        state: '待选择',
        need: ['一个方向', '之后随时可以换'],
        ai: ['按方向决定先生成什么', ''],
      };
    case 'world':
      return mode === 'world-to-characters'
        ? {
            task: '写一句背景，或逐项决定 AI 的提议',
            note: 'AI 提议的内容，要你点「采用」才会写进世界。',
            state: '可继续',
            need: ['至少一句背景', '其余五项都可以空着'],
            ai: ['补全空着的项', '提议规则与线索，等你确认'],
          }
        : {
            task: '检查 AI 从种子角色推断出的世界',
            note: '每一项都可以采用、改写，或者换一个。',
            state: '可继续',
            need: ['可以什么都不写'],
            ai: ['从种子角色推断六项设定', '每一项都等你采用或改写'],
          };
    case 'time':
      return {
        task: '决定这个世界的时间怎么走',
        note: '可以直接沿用现实日历，也可以给世界一套自己的日历。',
        state: '可继续',
        need: ['想用的纪年与月份', '或者直接沿用现实日历'],
        ai: ['日历命名与特殊日', '默认流速与闰期'],
      };
    case 'cast':
      return {
        task: '选择、编辑或换掉候选角色',
        note: '候选项不会自动正式加入世界，选入之后才算。',
        state: '可继续',
        need: ['挑选、编辑或换掉候选', '也可以自己加一位'],
        ai: ['依据世界提出候选角色', '他们之间的关系'],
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
