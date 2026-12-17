import type { CharacterRecord, WorldIdentity, WorldRecord } from '../../data/db';
import { listCalendarEventsForCharacter } from '../../data/calendarRepository';
import { listStickers } from '../../data/stickerRepository';
import { privateMatches, recentMessages, type ContextScope } from '../../data/scopedRepository';
import { contextLine } from '../../features/message/messageKinds';
import { requestTextCompletion, type ChatMessage } from './textProvider';
import { parseTurn, type ParsedTurn } from './replyParse';
import { aiTimeLine, clockFromTick, engineHours, formatEngine, sealTimeEngine } from '../../features/worlds/timeEngine';

export type { ParsedTurn };

function clip(value: string, max: number) {
  const text = value.trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

const CARD_PROTOCOL = [
  '你可以发用户能发的那些消息。默认发一条文字短信。要发特殊内容时，第一行必须是类型标签，后面用「字段: 值」。不要解释，不要 markdown。',
  'VOICE 然后下一行说出口的话。',
  'PHOTO 然后下一行照片里能看见的画面。语音和照片对双方都是真实媒体。',
  'STICKER 然后 NAME: 表情名（优先用已导入的名字）。',
  'TRANSFER 然后 AMOUNT: 金额  NOTE: 说明  STATUS: pending 或 received 或 returned',
  'GIFT 然后 TITLE: 礼物名  NOTE: 寄语',
  'FOOD 然后 TITLE: 餐品  MERCHANT: 店  ETA: 时间  NOTE: 叮嘱',
  'LOCATION 然后 TITLE: 地点  NOTE: 感想',
  'POKE 单独一行，表示戳一下。',
  '不要发真图、真语音、生图或预约。转账礼物外卖都是叙事卡，不是真的付款。',
  '用户发来的[卡片]是这个世界里真实发生的互动。按卡片回应，不要假装没看见。',
  '若本轮对对方有新理解、或值得记住的事实、或你自己需要记一笔反思：在发出去的内容之后另起一行写 @@ ，然后：',
  'VIEW 你对这个用户的最新理解（完整短文，会覆盖旧理解）',
  'MEM 关键词 | 一句话事实',
  'REFLECT 一句自我反思',
  '没有新东西就不要写 @@。@@ 之后用户看不见。不要为了写 @@ 而编造。',
].join('\n');

function loreHits(world: WorldRecord, query: string) {
  const terms = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return (world.loreEntries ?? [])
    .filter((entry) => {
      const hay = `${entry.keys.join(' ')} ${entry.content}`.toLocaleLowerCase();
      return entry.keys.some((key) => key && query.includes(key)) || terms.some((term) => hay.includes(term));
    })
    .slice(0, 2)
    .map((entry) => `${entry.keys[0] || '线索'}：${clip(entry.content, 180)}`);
}

export async function requestCharacterReply(input: {
  scope: ContextScope;
  world: WorldRecord;
  character: CharacterRecord;
  identity?: WorldIdentity;
  nudge?: string;
  signal?: AbortSignal;
}): Promise<ParsedTurn> {
  const history = await recentMessages(input.scope, 16);
  const lastUser = [...history].reverse().find((row) => row.sender === 'user');
  const query = [input.nudge, lastUser ? contextLine(lastUser) : ''].filter(Boolean).join(' ');
  const [stickers, memories, books, knowledge] = await Promise.all([
    listStickers(input.world.id),
    query.trim() ? privateMatches('memories', input.scope, query, 3) : Promise.resolve([]),
    query.trim() ? privateMatches('worldBook', input.scope, query, 2) : Promise.resolve([]),
    query.trim() ? privateMatches('knowledge', input.scope, query, 2) : Promise.resolve([]),
  ]);
  const engine = sealTimeEngine(input.world.timeEngine);
  const hours = engineHours(engine);
  const calendar = await listCalendarEventsForCharacter(input.world.id, input.character.id);
  const calendarLines = calendar
    .slice()
    .sort((a, b) => a.startTick - b.startTick)
    .slice(0, 4)
    .map((row) => {
      const when = formatEngine(engine, clockFromTick(engine, hours, row.startTick));
      return `${when.year} ${when.date} ${row.allDay ? '全天' : when.time} · ${row.title}${row.notes ? `（${clip(row.notes, 80)}）` : ''}`;
    });
  const stickerNames = [
    ...stickers.map((row) => row.name),
    '点',
    '环',
    '斜',
    '格',
    '波',
    '钉',
  ].filter(Boolean);

  const messages: ChatMessage[] = [
    {
      role: 'system',
      content: [
        `你正在「${input.world.name}」这个世界里，以角色「${input.character.name}」的身份用手机发线上消息。`,
        aiTimeLine(input.world.timeEngine),
        CARD_PROTOCOL,
        stickerNames.length ? `可用表情名：${stickerNames.join('、')}` : '',
        input.nudge ? input.nudge : '',
        input.world.description ? `世界背景：${clip(input.world.description, 800)}` : '',
        input.world.eraNotes?.length ? `时代：${clip(input.world.eraNotes.join(' / '), 240)}` : '',
        input.world.mood?.length ? `氛围：${clip(input.world.mood.join(' / '), 240)}` : '',
        input.world.rules ? `世界规则：${clip(input.world.rules, 500)}` : '',
        input.character.profile ? `角色设定：${clip(input.character.profile, 700)}` : '',
        input.character.userInsight?.trim()
          ? `你目前对这个用户的理解（可在 @@ 里用 VIEW 改写）：${clip(input.character.userInsight, 500)}`
          : '你对这个用户的理解还很少。有新观察时用 VIEW 写下来。',
        input.identity?.name || input.identity?.profile
          ? `你面对的用户在本世界的身份叫「${input.identity?.name.trim() || '你'}」。${clip(input.identity?.profile || '', 400)}`
          : '',
        input.identity?.notes?.trim() ? `对你的额外指导（用户备注，必须遵守）：${clip(input.identity.notes, 600)}` : '',
        calendarLines.length ? `与你有关的日程：\n${calendarLines.join('\n')}` : '',
        memories.length ? `相关记忆：\n${memories.map((row) => `- ${clip(row.content, 160)}`).join('\n')}` : '',
        books.length ? `角色世界书：\n${books.map((row) => `- ${clip(row.content, 160)}`).join('\n')}` : '',
        knowledge.length ? `角色知识库：\n${knowledge.map((row) => `- ${clip(row.content, 160)}`).join('\n')}` : '',
        (() => {
          const hits = loreHits(input.world, query);
          return hits.length ? `世界线索：\n${hits.join('\n')}` : '';
        })(),
      ]
        .filter(Boolean)
        .join('\n'),
    },
    ...history
      .map((row) => ({
        role: row.sender === 'user' ? ('user' as const) : ('assistant' as const),
        content: contextLine(row),
      }))
      .filter((row) => row.content),
  ];

  const result = await requestTextCompletion({ messages, signal: input.signal });
  return parseTurn(result.content, stickers);
}
