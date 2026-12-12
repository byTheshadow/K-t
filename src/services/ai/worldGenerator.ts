import {
  buildWorldGenerationPrompt,
  type CharacterSeed,
  type WorldGenerationRequest,
} from '../../features/worlds/worldGeneration';
import type { CharacterDraft } from '../../features/worlds/worldCreationContent';
import type { LoreEntry } from '../../features/worlds/worldDraft';
import { requestTextCompletion } from './textProvider';

export type GeneratedWorldFromCharacters = {
  worldName: string;
  background: string;
  era: string;
  places: string[];
  lore: Array<{ keys: string[]; content: string }>;
  endpointLabel: '主 API' | '备用 API';
  modelId: string;
};

function unwrapValue(field: unknown): unknown {
  if (field && typeof field === 'object' && 'value' in field) {
    return (field as { value: unknown }).value;
  }
  return field;
}

function asString(field: unknown): string {
  const value = unwrapValue(field);
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number') return String(value);
  return '';
}

function asStringList(field: unknown): string[] {
  const value = unwrapValue(field);
  if (Array.isArray(value)) {
    return value
      .map((item) => asString(item))
      .filter((item) => item.length > 0);
  }
  if (typeof value === 'string') {
    return value
      .split(/[\n；;]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function splitKeywords(raw: unknown): string[] {
  const value = unwrapValue(raw);
  if (Array.isArray(value)) {
    return value
      .flatMap((item) => asString(item).split(/[,，、\s]+/))
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(/[,，、\s]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function deriveKeywordFromSentence(sentence: string): string[] {
  const clean = sentence.trim();
  if (!clean) return [];
  const head = clean.split(/[：:，,。！？；\s]/)[0]?.trim() ?? '';
  if (head.length >= 2 && head.length <= 12) return [head];
  return [clean.slice(0, Math.min(6, clean.length))];
}

function extractLoreEntries(worldObj: Record<string, unknown>): Array<{ keys: string[]; content: string }> {
  const result: Array<{ keys: string[]; content: string }> = [];

  const rawLore = unwrapValue(worldObj.lore ?? worldObj.worldBook ?? worldObj.worldbook);
  if (Array.isArray(rawLore)) {
    for (const item of rawLore) {
      if (!item || typeof item !== 'object') continue;
      const entry = item as Record<string, unknown>;
      const content = asString(entry.content ?? entry.description ?? entry.rule ?? entry.text);
      if (!content) continue;
      const keys = splitKeywords(entry.keywords ?? entry.keys ?? entry.triggers);
      result.push({ keys: keys.length > 0 ? keys : deriveKeywordFromSentence(content), content });
    }
  }

  if (result.length === 0) {
    const rules = asStringList(worldObj.rules);
    for (const rule of rules) {
      result.push({ keys: deriveKeywordFromSentence(rule), content: rule });
    }
    const organizations = asStringList(worldObj.organizations);
    for (const org of organizations) {
      result.push({ keys: deriveKeywordFromSentence(org), content: org });
    }
  }

  return result.slice(0, 8);
}

function parseJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;

  try {
    const parsed = JSON.parse(candidate) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start >= 0 && end > start) {
      const sliced = candidate.slice(start, end + 1);
      const parsed = JSON.parse(sliced) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    }
  }
  throw new Error('AI 返回内容不是合法的 JSON 对象，请重试生成。');
}

function toCharacterSeeds(seeds: CharacterDraft[]): CharacterSeed[] {
  const byId = new Map(seeds.map((item) => [item.id, item]));
  return seeds
    .filter((item) => item.name.trim().length > 0)
    .map((item) => {
      const relations = item.relations
        .map((rel) => {
          const target = byId.get(rel.to)?.name.trim();
          if (!target) return '';
          return rel.label.trim() ? `与${target}：${rel.label.trim()}` : `与${target}有关联`;
        })
        .filter(Boolean)
        .join('；');

      return {
        id: item.id,
        name: item.name.trim(),
        visualImpression: item.appearance.trim() || undefined,
        situation: item.background.trim() || undefined,
        storyHooks: item.notes.trim() || undefined,
        relationships: relations || undefined,
      };
    });
}

/**
 * 角色生成世界：将用户填写的种子角色发送给已配置的 AI Endpoint，
 * 解析出可二次编辑的世界草案，不直接写入正式世界数据库。
 */
export async function generateWorldFromCharacters(params: {
  seeds: CharacterDraft[];
  premiseHint?: string;
  signal?: AbortSignal;
}): Promise<GeneratedWorldFromCharacters> {
  const characterSeeds = toCharacterSeeds(params.seeds);
  if (characterSeeds.length === 0) {
    throw new Error('请至少填写一位种子角色的姓名，再调用 API 创造世界。');
  }

  const request: WorldGenerationRequest = {
    mode: 'characters-to-world',
    characterSeeds,
    worldSeed: params.premiseHint?.trim() ? { premise: params.premiseHint.trim() } : undefined,
  };

  const basePrompt = buildWorldGenerationPrompt(request);
  const loreGuidance = [
    '补充字段要求：在 world 对象中除了 name、summary、background、era、setting、rules、locations 外，请同时提供 world.lore 数组，每项形如 { "keywords": ["关键词1", "关键词2"], "content": "一条具体规则或设定" }，以便按关键词按需检索，避免整本进入上下文。',
    '如果年代信息已经自然融入 background，world.era 可以简洁概括或留空；locations 给出 2-5 个与角色紧密相关的核心地点即可。',
  ].join('\n');

  const completion = await requestTextCompletion({
    signal: params.signal,
    temperature: 0.75,
    messages: [
      {
        role: 'system',
        content: '你是 K(−t) 的世界设定生成器。仅返回严格合法的单个 JSON 对象，不要包含额外说明文字。',
      },
      {
        role: 'user',
        content: `${basePrompt}\n\n${loreGuidance}`,
      },
    ],
  });

  const parsed = parseJsonObject(completion.content);
  const worldRaw = parsed.world && typeof parsed.world === 'object' ? (parsed.world as Record<string, unknown>) : parsed;

  const worldName = asString(worldRaw.name);
  const summary = asString(worldRaw.summary);
  const backgroundMain = asString(worldRaw.background);
  const setting = asString(worldRaw.setting);
  const relationshipPremise = asString(worldRaw.relationshipPremise);

  const backgroundParts = [backgroundMain || summary, setting, relationshipPremise].filter(
    (part, index, list) => part.length > 0 && list.indexOf(part) === index,
  );
  const background = backgroundParts.join('\n\n').trim();

  if (!background) {
    throw new Error('AI 返回的世界草案缺少世界观背景，请重试生成。');
  }

  return {
    worldName,
    background,
    era: asString(worldRaw.era),
    places: asStringList(worldRaw.locations).slice(0, 8),
    lore: extractLoreEntries(worldRaw),
    endpointLabel: completion.endpointLabel,
    modelId: completion.modelId,
  };
}

export function toDraftLoreEntries(entries: Array<{ keys: string[]; content: string }>): LoreEntry[] {
  const stamp = Date.now();
  return entries.map((entry, index) => ({
    id: `lore-ai-${stamp}-${index}`,
    keys: entry.keys,
    content: entry.content,
    ai: true,
  }));
}
