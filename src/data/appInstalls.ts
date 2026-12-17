import { db, type AppInstallRecord } from './db';
import { deleteMessageMediaForWorld } from './dataMaintenance';
import { clearCalendarForWorld } from './calendarRepository';
import { clearLightconeForWorld } from './lightconeRepository';

export const APP_CATEGORIES = {
  story: '故事',
  time: '时间',
  tool: '工具',
} as const;

export const BUILTIN_APPS = [
  {
    id: 'message',
    name: '信息',
    latin: 'Message',
    category: 'story',
    frame: 'block',
    icon: 'message',
    note: '发送消息，线上聊天。同一角色可开多扇窗。',
    does: '在这个世界里和角色一对一说话。',
    changes: '会话会按世界隔离；角色只记得自己亲历或获知的事。',
  },
  {
    id: 'calendar',
    name: '日历',
    latin: 'Calendar',
    category: 'time',
    frame: 'frame',
    icon: 'calendar',
    note: '功能性日程与将发生的事，不是世界日历规则编辑器。',
    does: '记下将发生的事件，按世界 tick 排序。用户和角色都能写。',
    changes: '月与日视图；简单重复；过了的事仍留在日历里。',
  },
  {
    id: 'settings',
    name: '世界',
    latin: 'World',
    category: 'tool',
    frame: 'block',
    icon: 'world',
    note: '修改这个世界已经写下的设定。',
    does: '查阅并改背景、地点与世界书。',
    changes: '不改外观；只动这个世界已经定下的规则。',
  },
  {
    id: 'roster',
    name: '角色',
    latin: 'Character',
    category: 'story',
    frame: 'frame',
    icon: 'character',
    note: '改角色、新增角色、管理 NPC。与身份 App 分开。',
    does: '为角色生成档案页，随剧情追加注释。',
    changes: '可增改删角色与 NPC；画像会压缩后落盘。身份仍在身份 App。',
  },
  {
    id: 'identity',
    name: '身份',
    latin: 'Identity',
    category: 'story',
    frame: 'frame',
    icon: 'identity',
    note: '仅用户在本世界的自己。手写身份卡：墨块、描边、半调。',
    does: '查看并填写你在这个世界里的身份。',
    changes: '每个世界只有一个你。可以改称呼和人设，不能删，也不能卸装。',
  },
  {
    id: 'time',
    name: '世界时钟',
    latin: 'Clock',
    category: 'time',
    frame: 'orb',
    icon: 'clock',
    note: '核对该世界时间引擎此刻走到哪里，并编辑怎么走。',
    does: '显示纪年与此刻；可拨钟、改流速、改一天几小时。跟现实同步时不能拨钟。',
    changes: '回大厅会按规则暂停或继续；AI 只拿此刻，不拿整份历法。',
  },
  {
    id: 'lightcone',
    name: '光锥',
    latin: 'Light Cone',
    category: 'story',
    frame: 'frame',
    icon: 'lightcone',
    note: '已发生、不可撤回的事。图钉为原点，点阵铺开成锥。',
    does: '列出过去光锥里已经落下的事件。',
    changes: '日历过线后落入光锥；只读；重复系列只记第一次。',
  },
] as const;

export type BuiltinAppId = (typeof BUILTIN_APPS)[number]['id'];

/** 身份是这个世界里的你，不能移出桌面，也不能清空卸装。 */
export const LOCKED_APP_IDS = ['identity'] as const;

export function isLockedApp(appId: string) {
  return (LOCKED_APP_IDS as readonly string[]).includes(appId);
}

export function catalogEntry(appId: string) {
  return BUILTIN_APPS.find((item) => item.id === appId);
}

export async function listInstalls(worldId: string) {
  return db.appInstalls.where('worldId').equals(worldId).toArray();
}

export async function installApp(worldId: string, appId: BuiltinAppId, displayName?: string) {
  const existing = await db.appInstalls.where('[worldId+appId]').equals([worldId, appId]).first();
  const now = Date.now();
  const catalog = catalogEntry(appId);
  if (existing) {
    const next: AppInstallRecord = {
      ...existing,
      enabled: true,
      displayName: displayName?.trim() || existing.displayName,
      updatedAt: now,
    };
    await db.appInstalls.put(next);
    return next;
  }
  const count = await db.appInstalls.where('worldId').equals(worldId).count();
  const record: AppInstallRecord = {
    id: crypto.randomUUID(),
    worldId,
    appId,
    enabled: true,
    displayName: displayName?.trim() || catalog?.name || appId,
    x: 24 + (count % 4) * 88,
    y: 96 + Math.floor(count / 4) * 108,
    createdAt: now,
    updatedAt: now,
  };
  await db.appInstalls.add(record);
  return record;
}

export async function hideApp(worldId: string, appId: string) {
  if (isLockedApp(appId)) return;
  const existing = await db.appInstalls.where('[worldId+appId]').equals([worldId, appId]).first();
  if (!existing) return;
  await db.appInstalls.put({ ...existing, enabled: false, updatedAt: Date.now() });
}

export async function clearAppData(worldId: string, appId: string) {
  if (isLockedApp(appId)) return;
  if (appId === 'calendar') await clearCalendarForWorld(worldId);
  if (appId === 'lightcone') await clearLightconeForWorld(worldId);
  if (appId === 'message') {
    await deleteMessageMediaForWorld(worldId);
    await db.transaction('rw', db.sessions, db.messages, db.chatSettings, db.stickers, async () => {
      await db.sessions.where('worldId').equals(worldId).delete();
      await db.messages.where('worldId').equals(worldId).delete();
      await db.chatSettings.where('worldId').equals(worldId).delete();
      await db.stickers.where('worldId').equals(worldId).delete();
    });
  }
  const existing = await db.appInstalls.where('[worldId+appId]').equals([worldId, appId]).first();
  if (existing) await db.appInstalls.delete(existing.id);
}

export async function deleteInstallsForWorld(worldId: string) {
  await db.appInstalls.where('worldId').equals(worldId).delete();
}
