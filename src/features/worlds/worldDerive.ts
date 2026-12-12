import type { CharacterDraft } from './worldCreationContent';
import type { Draft } from './worldDraft';

const SURNAMES = ['顾', '苏', '江', '陆', '温', '谢', '宋', '程', '叶', '许', '傅', '钟'];
const GIVEN = ['见', '遥', '南', '衍', '清', '野', '屿', '川', '岚', '柏', '疏', '闻'];

/** 稳定哈希：相同输入得到稳定占位名，避免每次渲染乱跳。 */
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

export function loreLines(draft: Draft): string[] {
  return draft.lore
    .filter((entry) => entry.content.trim().length > 0)
    .map((entry) => (entry.keys.length > 0 ? `${entry.keys.join('、')}：${entry.content.trim()}` : entry.content.trim()));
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
 * 世界先方向的本地候选角色模拟（本轮不接 API，只输出精简角色卡草稿供挑选与编辑）。
 * 不内置固定故事人设，仅保留基于用户输入的轻量占位信息。
 */
export function deriveCandidates(draft: Draft, salt = ''): CharacterDraft[] {
  const places = placeNames(draft);
  const lore = loreLines(draft);
  const background = firstClause(draft.text.bg);
  const era = firstClause(draft.text.era, 16);
  const seedKey = `${draft.text.bg}|${draft.text.era}|${places.join(',')}|${lore.join('|')}|${draft.seed}|${salt}`;

  return Array.from({ length: 4 }, (_, index) => {
    const place = places[index % Math.max(1, places.length)];
    const loreRef = lore[index % Math.max(1, lore.length)];
    const bgParts = [
      place ? `常出现在「${place}」一带` : background ? `生活在「${background}」的世界中` : '待补充身份背景',
      era ? `所处年代参考：${era}` : '',
    ].filter(Boolean);

    return {
      id: `cand-${Date.now()}-${index + 1}`,
      name: nameAt(seedKey + draft.mode, index),
      portraitUrl: '',
      appearance: '',
      background: bgParts.join('；'),
      notes: loreRef ? `关联世界书条目：${firstClause(loreRef, 20)}` : '',
      relations: [],
    };
  });
}
