import type { CharacterDraft, FieldKey } from './worldCreationContent';
import type { Draft } from './worldDraft';

const SURNAMES = ['顾', '苏', '江', '陆', '温', '谢', '宋', '程', '叶', '许', '傅', '钟'];
const GIVEN = ['见', '遥', '南', '衍', '清', '野', '屿', '川', '岚', '柏', '疏', '砚'];
const JOBS = ['常客', '看守', '记录者', '学徒', '联络人', '外来者', '修补匠', '值夜人'];

/** 稳定哈希：同样的输入每次得到同样的结果，避免每次渲染角色名乱跳。 */
function hash(seed: string): number {
  let value = 2166136261;
  for (const char of seed) {
    value ^= char.charCodeAt(0);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

function nameAt(seed: string, index: number): string {
  const value = hash(`${seed}#${index}`);
  const surname = SURNAMES[value % SURNAMES.length];
  const given = GIVEN[(value >>> 8) % GIVEN.length];
  const given2 = GIVEN[(value >>> 16) % GIVEN.length];
  return index % 3 === 0 ? `${surname}${given}` : `${surname}${given}${given2}`;
}

/** 取第一句、去掉结尾标点，最长 22 字。 */
export function firstClause(text: string, limit = 22): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const cut = clean.split(/[。！？；\n]/)[0] ?? clean;
  const chars = Array.from(cut);
  return chars.length > limit ? `${chars.slice(0, limit).join('')}…` : cut;
}

export function placeNames(draft: Draft): string[] {
  return draft.lists.place.map((item) => item.text.trim()).filter((text) => text.length > 0);
}

export function guideLines(draft: Draft): string[] {
  return draft.lists.guide.map((item) => item.text.trim()).filter((text) => text.length > 0);
}

export function seedNames(draft: Draft): string[] {
  return draft.seeds.map((seed) => seed.name.trim()).filter((name) => name.length > 0);
}

export function selectedNames(draft: Draft): string[] {
  return draft.selected
    .map((id) => draft.candidates.find((item) => item.id === id)?.name)
    .filter((name): name is string => Boolean(name));
}

/**
 * 候选角色按用户自己写下的内容推出来，不使用任何预设的示例人物。
 * 姓名是生成的占位值，身份取自用户填的地点，目标取自用户写的背景。
 */
export function deriveCandidates(draft: Draft): CharacterDraft[] {
  const places = placeNames(draft);
  const guides = guideLines(draft);
  const seedText = draft.seed.trim();
  const background = firstClause(draft.text.bg);
  const anchor = places[0] ?? (background ? background : '这个世界');
  const seedKey = `${draft.text.bg}|${draft.text.era}|${places.join(',')}|${seedText}`;

  return Array.from({ length: 6 }, (_, index) => {
    const place = places[index % Math.max(1, places.length)] ?? anchor;
    const job = JOBS[index % JOBS.length];
    const goalSource = guides[index % Math.max(1, guides.length)];
    return {
      id: `cand-${index + 1}`,
      name: nameAt(seedKey + draft.mode, index),
      role: `${place}的${job}`,
      look: '',
      traits: [],
      voice: '',
      line: '',
      goal: goalSource
        ? `遵守「${firstClause(goalSource, 14)}」这件事上，他并不打算让步。`
        : background
          ? `弄清「${background}」背后真正发生过什么。`
          : `在${place}等一个还没到的人。`,
      relations: [],
    };
  });
}

/** AI 提议：全部由当前草案推出来，可以换一个。 */
export function proposalVariants(key: FieldKey, draft: Draft): (string | string[])[] {
  const places = placeNames(draft);
  const guides = guideLines(draft);
  const seeds = seedNames(draft);
  const background = firstClause(draft.text.bg);
  const era = firstClause(draft.text.era);
  const lead = seeds[0] ?? '';
  const place = places[0] ?? '';

  switch (key) {
    case 'bg':
      return [
        place
          ? `${place}一带。日子照旧，只是有些事一直没被说清。`
          : `${lead || '有人'}在这里过日子。一件不寻常的小事，把所有人慢慢牵到一起。`,
        background ? `${background}。` : `${era || '这个年代'}，${place || '这里'}的人各自守着一件不说出口的事。`,
      ];
    case 'guide':
      return [
        ['叙事保持克制，不主动解释设定', '角色不会一次把心事说完'],
        place ? [`${place}的日常细节要具体`, '冲突靠行动推动，不靠独白'] : ['冲突靠行动推动，不靠独白'],
      ];
    case 'era':
      return [
        era || '架空年代。用器物、称呼和交通方式暗示，不点明具体年份。',
        background ? `与「${background}」相称的时代。` : '没有确切年代，人们用生活里的事来记时间。',
      ];
    case 'place':
      return [
        places.length > 0 ? [...places, '一处还没被提到的地方'] : ['中心地点', '一个安静的角落', '对外的出入口'],
        place ? [`${place}的内部`, '只在特定时刻开放的地方'] : ['主要街道', '私下的房间'],
      ];
    default:
      return [''];
  }
}
