import { db, type AppInstallRecord } from './db';

export const APP_CATEGORIES = {
  story: '故事',
  time: '时间',
  tool: '工具',
  look: '外观',
} as const;

export const BUILTIN_APPS = [
  {
    id: 'message',
    name: '信箱',
    latin: 'Mailbox',
    category: 'story',
    frame: 'block',
    note: '角色会在你不在的时候写信。本阶段尚未接入收发。',
    does: '接收角色的主动消息，按时间排成一叠。',
    changes: '开启主动消息后，通知里会出现世界的回音。',
  },
  {
    id: 'roster',
    name: '档案',
    latin: 'Dossier',
    category: 'story',
    frame: 'block',
    note: '本世界的角色与你的身份。',
    does: '为角色生成档案页，随剧情追加注释。',
    changes: '角色卡多出未说出口一栏，AI 会引用它。',
  },
  {
    id: 'time',
    name: '世界时钟',
    latin: 'World Clock',
    category: 'time',
    frame: 'orb',
    note: '查看这个世界现在的日期与走时规则。',
    does: '设定纪年、日历与流速，在入口上显示世界时间。',
    changes: '你不在的时候世界仍可走；完整走动尚未接入。',
  },
  {
    id: 'beautify',
    name: '美化',
    latin: 'Beautify',
    category: 'look',
    frame: 'orb',
    note: '世界主题：纸、墨、强调色、底纹与构图。',
    does: '改这个世界的颜色、圆角、底纹、字体与壁纸构图。',
    changes: '进世界后的外壳变了；大厅全局主题不变。',
  },
  {
    id: 'settings',
    name: '世界设定',
    latin: 'Codex',
    category: 'tool',
    frame: 'frame',
    note: '背景、规则世界书与已落盘字段。',
    does: '查阅已写入的世界观、地点与身份。',
    changes: '不改外观；只让你看见这个世界已经定下的规则。',
  },
] as const;

export type BuiltinAppId = (typeof BUILTIN_APPS)[number]['id'];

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
  const existing = await db.appInstalls.where('[worldId+appId]').equals([worldId, appId]).first();
  if (!existing) return;
  await db.appInstalls.put({ ...existing, enabled: false, updatedAt: Date.now() });
}

export async function clearAppData(worldId: string, appId: string) {
  if (appId === 'message') {
    await db.transaction('rw', db.sessions, db.messages, async () => {
      await db.sessions.where('worldId').equals(worldId).delete();
      await db.messages.where('worldId').equals(worldId).delete();
    });
  }
  const existing = await db.appInstalls.where('[worldId+appId]').equals([worldId, appId]).first();
  if (existing) await db.appInstalls.delete(existing.id);
}

export async function deleteInstallsForWorld(worldId: string) {
  await db.appInstalls.where('worldId').equals(worldId).delete();
}
