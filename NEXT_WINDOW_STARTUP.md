# K(−t) 下一窗口启动包｜2026-12-17 世界 App 与星空壳之后

**上一窗：** 世界 App 按 `世界信息_v2` 重排；空世界星空壳按 `空世界-星空` 接入。存档：`SESSION-2026-12-17-世界App与星空壳.md`。更早：`SESSION-2026-12-16-身份光锥记忆与回复.md`。

本窗不要先发明新壳。优先用户开口的下一件。默认候选：

1. **角色 App 继续修**（编辑态、窄屏）。用户说过慢慢改。
2. **Message 主页**（仍等用户开口）。
3. **光锥视觉**（后置）。
4. **星空「有物」填法**（仍等参考）。

不要另打一轮记忆 API。不要改创建向导。不要重做世界时钟。世界 App 不要再加掷骰或时间推杆。不要重做刚收完的世界 App 排版和星空空壳。

先读：

1. 本启动包 + 上一窗存档
2. `MASTER_PLAN.md` · `DECISIONS.md`（冲突时：**用户本窗口头 + 本包** 覆盖旧实现）
3. 日历规则仍以 `DECISIONS.md`「日历 App」为准

## 当前仓库

- GitHub：`https://github.com/byTheshadow/K-t` · `main`
- 本地：`G:\全新工具区域\K(-t)`
- 只写 `K(-t)`。不改 `WHEN-I-with-U`。不在 C 盘装依赖。Vite 用完关掉。Git：

```
git -c safe.directory="G:/全新工具区域/K(-t)"
```

禁止改 git config。

## 本地怎么跑

```
npx vite --host 127.0.0.1 --port 5173
```

打开 `http://127.0.0.1:5173/K-t/`。

## 已经落地（不要重做）

- 加载闸门、商店一层点阵、身份/光锥图标、Message 多窗/刻度/纸盒/窗口设置。
- **时间引擎** + **世界时钟**（视觉 OK）。
- **日历 App**：tick、月+日、用户/角色可写、简单重复；过线写入光锥。
- **角色 App**：全屏 CRUD；名单留白与动效；记忆与「对用户的理解」可改。
- **世界 App**：v2 一页写入（背景/时代/氛围/地点/规则/线索）。不要加掷骰/推杆。
- **光锥**：只读；重复只记第一次；角色不能写。视觉后置。
- **身份 App**：称呼/人设/头像/备注；唯一 user；进世界即钉；不可卸装。
- **Message 回复**：用户同款卡片；日程/规则/备注进上下文；`@@` 同轮落下理解与记忆，不另打模型。
- **桌面壳**：图钉虚无（默认）+ **星空空世界**（美化可切）。有物仍等参考。

## 计划已核对（不要再问一遍）

| 地基 | 结论 |
|---|---|
| 时间引擎 | 完成。时钟不要重做 |
| 日历 | 地基完成。过线写入光锥。相关日程已进 AI |
| 光锥 | 地基完成。只读。美化后置 |
| 身份 App | 四栏 + 不可卸装 |
| 世界 App | v2 已接。不要加掷骰/推杆 |
| 星空空壳 | 已接。有物仍等参考 |
| Message | 线上收发 + 角色同款卡片。主页等开口 |
| 记忆 / 理解 | 同轮 `@@`。不另打 API |
| 真图真语音 / MCP / 气泡 CSS / 创建向导 | 后置 |

## 不要顺手做

- 重做世界时钟视觉、光锥海报、世界 App 排版、星空空壳。
- 大厅大改、创建向导。
- 真图真语音、生图、MCP、气泡 CSS。
- 为记忆再加一轮模型调用。
- 为 Motion-Primitives 装 Tailwind。
- 给商店再加点阵。
- 发明星空「有物」构图。

## 关键路径

| 用途 | 路径 |
|---|---|
| 角色 | `CharacterApp.tsx`、`character-app.css` |
| 世界 App | `WorldInfoApp.tsx`、`world-info.css` |
| 星空壳 | `StarfieldDesk.tsx`、`starfieldSky.ts`、`WorldDesktop.tsx` |
| 日历 | `calendarRepository.ts`、`CalendarApp.tsx` |
| 光锥 | `lightconeRepository.ts`、`LightconeApp.tsx` |
| 身份 | `worldRepository.ts`、`IdentityApp.tsx` |
| 回复解析 | `src/services/ai/replyParse.ts`、`messageReply.ts` |
| 记忆 | `memoryRepository.ts` `applyReplyPrivate` |
| 落盘 | `src/data/db.ts` v7 `lightconeEvents`；角色 `userInsight`；世界 `eraNotes`/`mood` |

## 做完怎么交接

- 更新本启动包；写新 `SESSION-*.md`。
- 若要 push：先列出包含/不包含，等人点头。
