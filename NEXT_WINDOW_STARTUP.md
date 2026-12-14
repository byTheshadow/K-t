# K(−t) 下一窗口启动包｜2026-12-14 晚

**上一窗代码已随本轮 push。** 存档：`SESSION-2026-12-14-信息复盘交互.md`。

本窗点名任务：**等人看过复盘交互后再改视觉细节；不要自己开记忆系统。**

先读：

1. `SESSION-2026-12-14-信息复盘交互.md`
2. 本启动包
3. `DECISIONS.md`（冲突时以最新用户口头复盘为准）

## 当前仓库

- GitHub：`https://github.com/byTheshadow/K-t` · `main`
- 本地：`G:\全新工具区域\K(-t)`
- **push 前必须协商范围。** 只写 `K(-t)`。不改 `WHEN-I-with-U`。不在 C 盘装依赖。Vite 用完关掉。

## 本地怎么跑

```
npx vite --host 127.0.0.1 --port 5173
```

打开 `http://127.0.0.1:5173/K-t/`。Git：

```
git -c safe.directory="G:/全新工具区域/K(-t)"
```

禁止改 git config。

## 已经在 main 上的主路径（不要当没做过）

- 多窗列表、删窗/清记录、汉堡附件页、双按钮、真图真语音入口关闭。
- 文字语音/文字图对模型当真实媒体；AI 可用 `VOICE`/`PHOTO` 发送。
- 可导入贴纸；戳一戳=双击头像。
- 设置：placeholder、背景图、打字皮肤框架。无主动消息 / 气泡 CSS / MCP。
- Dexie v5：`chatSettings.sessionId`、`stickers`。

## 本窗可能要做（等用户看完再定）

- 列表 / 转账 / 礼物 / 设置页的进一步美化（用户说哪里不像产品）。
- 打字指示器新皮肤（**等用户给参考**，不要自己发明）。
- 若要再 push：先列出包含/不包含，等人点头。

## 不要顺手做

- 记忆系统本体。
- 主动消息、气泡 CSS、MCP。
- 图片/语音识别、生图 API、角色 TTS。
- 改创建向导；大厅美化精修；星空壳。

## 关键路径

| 用途 | 路径 |
|---|---|
| 信息 App | `src/features/message/` |
| 会话 / 消息 | `src/data/messageRepository.ts`、`src/data/db.ts` |
| 聊天设置 | `src/data/chatSettingsRepository.ts` |
| 贴纸 | `src/data/stickerRepository.ts` |
| 回复 | `src/services/ai/messageReply.ts` |

## 做完怎么交接

- 更新本启动包；写新 `SESSION-*.md`。
- 若要 push：先列出包含/不包含，等人点头。
