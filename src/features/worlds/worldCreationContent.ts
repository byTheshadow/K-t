import type { PreparedImage } from '../../services/media/imageStorage';
import type { WorldGenerationMode } from './worldGeneration';

export type SectionKey = 'entry' | 'world' | 'time' | 'cast' | 'seeds' | 'self' | 'result';

/** 世界设定：世界观背景、按关键词检索的世界书，以及可选的年代与地点。 */
export type FieldKey = 'bg' | 'guide' | 'era' | 'place';

export type FieldDef = {
  key: FieldKey;
  name: string;
  latin: string;
  kind: 'text' | 'list' | 'lore';
  required?: boolean;
  runs?: boolean;
  question: string;
  use: string;
  placeholder: string;
  tips: string[];
};

export const FIELD_DEFS: FieldDef[] = [
  {
    key: 'bg',
    name: '故事的世界观背景',
    latin: 'World Premise',
    kind: 'text',
    required: true,
    runs: true,
    question: '这个故事的世界观背景是什么？',
    use: '作为当前世界的共享背景提供给 AI。它不是某个角色的私人记忆。',
    placeholder: '写下故事发生的世界：社会与环境如何运转、与现实有哪些不同。若年代与地点已写在这里，下面对应项可直接留空。',
    tips: ['先写世界本身，不必刻意拆成多个板块', '单个角色私下知道的信息，留给角色档案与私有记忆'],
  },
  {
    key: 'guide',
    name: '规则世界书',
    latin: 'Worldbook',
    kind: 'lore',
    runs: true,
    question: '有哪些规则或设定需要按关键词触发？',
    use: '采用「关键词 + 具体内容」保存。后续仅在对话命中关键词时注入对应条目，不会把整本世界书全量塞进上下文。',
    placeholder: '输入触发关键词，用逗号、顿号或空格分隔',
    tips: ['一条条目只写一项规则或专有设定', '关键词尽量使用对话中会直接出现的词'],
  },
  {
    key: 'era',
    name: '年代信息',
    latin: 'Era',
    kind: 'text',
    question: '需要单独补充年代信息吗？',
    use: '选填。若世界观背景中已包含时代说明，可以直接留空，避免重复占用上下文。',
    placeholder: '可留空。填写该世界的时代阶段、器物或技术水平等补充。',
    tips: ['留空不会影响下一步', '后续进入世界后仍可随时修改'],
  },
  {
    key: 'place',
    name: '地点 / 空间',
    latin: 'Places',
    kind: 'list',
    question: '需要单独列出哪些地点或空间？',
    use: '选填。列出的地点会作为场景候选参考，不会强制全部同时出现。',
    placeholder: '可留空。输入一个地点后按回车或点击添加',
    tips: ['留空不会阻止继续', '可只写最常用的核心场所，其余在互动中自然展开'],
  },
];

export const TEXT_KEYS = ['bg', 'era'] as const;
export const LIST_KEYS = ['place'] as const;

export type TextKey = (typeof TEXT_KEYS)[number];
export type ListKey = (typeof LIST_KEYS)[number];

/** 紧凑角色卡（参考 SillyTavern 精简结构）：姓名、图片、外貌词、身份背景、其他补充信息、关系。 */
export type CharacterDraft = {
  id: string;
  name: string;
  portraitUrl: string;
  portraitPrepared?: PreparedImage;
  appearance: string;
  background: string;
  notes: string;
  relations: { to: string; label: string }[];
};

export function blankCharacter(id: string): CharacterDraft {
  return {
    id,
    name: '',
    portraitUrl: '',
    appearance: '',
    background: '',
    notes: '',
    relations: [],
  };
}

export const CHARACTER_DRAFT_PLACEHOLDER: CharacterDraft = blankCharacter('character');

export type IdentityMode = 'later' | 'outsider' | 'local' | 'custom';

export const IDENTITY_OPTIONS: { value: IdentityMode; tag: string; name: string; description: string }[] = [
  { value: 'later', tag: '默认', name: '进入后再决定', description: '先不填写，待进入世界需要你出场时再设定。' },
  { value: 'outsider', tag: '', name: '外来者', description: '刚来到这个世界，角色最初并不认识你。' },
  { value: 'local', tag: '', name: '本地人', description: '原本就生活在这里，与部分角色已有交集。' },
  { value: 'custom', tag: '', name: '自定义身份', description: '用简短描述定义你在这个世界中的角色。' },
];

/** 时间流速的可选档位；用户也可以直接输入数字。 */
export const SPEEDS = [0.25, 0.5, 1, 2, 4, 7, 12, 24];

/** 自定义日历的空白结构起点（不含任何示例世界的纪年或节日）。 */
export const DEFAULT_MONTHS: { name: string; days: number }[] = [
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

export const DEFAULT_WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export const DEFAULT_SPECIAL_DAYS: { name: string; month: number; day: number }[] = [];

/** 世界创建的步骤流：两个方向从第一步开始按顺序展开。 */
export function flowFor(mode: WorldGenerationMode): SectionKey[] {
  return mode === 'world-to-characters'
    ? ['world', 'time', 'cast', 'self', 'result']
    : ['seeds', 'world', 'time', 'self', 'result'];
}

export const SECTION_META: Record<SectionKey, { rail: string; name: string; latin: string; optional?: string }> = {
  entry: { rail: '起点', name: '创造世界', latin: 'A New World' },
  world: { rail: '世界', name: '世界观设定', latin: 'The Setting' },
  time: { rail: '时间', name: '时间引擎', latin: 'The Calendar' },
  cast: { rail: '角色', name: '候选角色', latin: 'The Cast' },
  seeds: { rail: '角色', name: '种子角色', latin: 'The Seeds' },
  self: { rail: '身份', name: '你的身份', latin: 'Who You Are', optional: '可稍后' },
  result: { rail: '预览', name: '草案预览', latin: 'The Proof' },
};

/** 每一步的任务说明与输入输出边界。 */
export function briefFor(
  section: SectionKey,
  mode: WorldGenerationMode,
): { task: string; note: string; state: string; need: string[]; ai: string[] } {
  const worldFirst = mode === 'world-to-characters';
  switch (section) {
    case 'entry':
      return {
        task: '选择创造方向',
        note: worldFirst
          ? '先写下故事的世界观背景，再整理时间与候选角色。'
          : '先填写一位或几位角色卡，再调用 API 从角色出发创造世界。',
        state: '待选择',
        need: ['选择一种创造方向', '方向随时可返回切换'],
        ai: [
          worldFirst ? '按世界观梳理候选角色草案' : '根据种子角色调用 API 生成世界草案',
          '生成结果均可逐项编辑',
        ],
      };
    case 'world':
      return worldFirst
        ? {
            task: '填写故事的世界观背景',
            note: '规则世界书、年代信息和地点均可留空；世界书采用关键词触发，避免全量塞入上下文。',
            state: '填写中',
            need: ['故事的世界观背景（必填）', '规则世界书、年代、地点均为选填'],
            ai: ['保存为共享世界背景，不混入角色私有记忆', '世界书仅按关键词命中时注入'],
          }
        : {
            task: '审阅并二次修改 API 生成的世界',
            note: '以下内容由 API 根据你的种子角色生成。你可以直接改写任何字段，或重新调用 API 生成。',
            state: '可修改',
            need: ['检查生成结果并按需改写', '确认前不会写入正式世界'],
            ai: ['已从种子角色推导出世界观与规则世界书', '你修改过的内容会标记为已编辑'],
          };
    case 'time':
      return {
        task: '先决定这个世界的时间怎么走',
        note: '走时方式与日子写法分开。古风、西幻默认仍按地球流速，只是年份可以停在过去、月份用另一套名字。',
        state: '可继续',
        need: ['选择走时方式', '选择公历 / 古风 / 西幻 / 自拟'],
        ai: ['底层只记录事件顺序，改月份名不会打乱历史', '进入世界后仍可调整显示规则'],
      };
    case 'cast':
      return {
        task: '挑选、编辑或补充候选角色',
        note: '候选角色采用精简角色卡结构；仅被选入的角色才会进入草案预览。',
        state: '可继续',
        need: ['勾选要保留的角色，或自行添加', '每张卡片均可直接编辑'],
        ai: ['仅作为待确认草案展示', '不会自动写入角色私有记忆'],
      };
    case 'seeds':
      return {
        task: '填写种子角色卡',
        note: '填写完成后点击下一步，将调用你在设置中配置的 API，以这些角色为起点创造世界。',
        state: '待填写',
        need: ['至少填写一位角色的姓名', '图片、外貌词、身份背景、补充与关系均可按需填写'],
        ai: ['下一步将调用 API 创造世界观、世界书与可选地点', '生成结果支持二次修改'],
      };
    case 'self':
      return {
        task: '设定你的世界身份（可跳过）',
        note: '每个世界拥有独立身份；你可以现在写好，也可以留到进入世界后再决定。',
        state: '可跳过',
        need: ['选择身份方式，或保持默认稍后决定'],
        ai: ['该身份仅属于当前世界，不跨世界共享'],
      };
    default:
      return {
        task: '逐项核对世界草案',
        note: '当前页面只到草案预览为止，不会写入正式世界数据库。',
        state: '待确认',
        need: ['核对各项设定，或返回任意一步修改'],
        ai: ['清晰标注用户输入、API 生成与用户修改'],
      };
  }
}
