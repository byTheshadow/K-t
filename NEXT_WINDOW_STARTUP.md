# K(−t) 下一窗口启动包

先读：`SESSION-2026-12-12-进入世界与大厅粒子.md`。

## 当前仓库

- GitHub：`https://github.com/byTheshadow/K-t` · 分支 `main`
- 本地：`G:\全新工具区域\K(-t)`
- **远程仍是** `9383531`（创建页验收那轮）。进入世界、大厅粒子、美化白名单都在工作区，**未 commit、未 push**。
- 用户要求：下一窗口继续改本地；需要上线验收时再问一句 push。

## 本地怎么跑（用完关掉）

- 在 `G:\全新工具区域\K(-t)`：`npx vite --host 127.0.0.1 --port 5173`
- 打开：`http://127.0.0.1:5173/K-t/`
- GitHub Pages / 已安装 PWA **没有**本轮功能（最后一步仍会显示「仅预览」）。
- 不要在 C 盘装依赖；不要挂着 Vite 过夜。

## 本轮已落地（待用户在本地验收）

- 创建最后一步写入 IndexedDB 并进入 `/world/:id`。
- 大厅进入此世界 / 再创一个世界。
- 空桌面 + 四枚 FAB + 应用安装表 + 卸装两种语义。
- 大厅粒子场对齐 `world-hall-v2.html`。
- 世界美化：六色 + 圆角/边框/底纹/字体/壁纸构图白名单。
- 进世界套世界主题，回大厅恢复全局主题。

## 下一窗口先做什么

按用户原话优先：

1. **世界界面视觉**：等 Claude 或用户给预览，再改 `WorldDesktop` / `world-desktop.css`。没有预览就不要发明新默认桌面。
2. **需要的话**：按预览微调 FAB、空状态、壁纸构图，仍走 CSS 变量与 SVG。
3. **用户要验收进入世界时**：用本地地址走流程，不要以为 Pages 已更新。
4. 不要改已验收的创建向导步骤。

## 仍后置

- 创建完成时的可选世界观主题预览。
- 上传壁纸、AI JSON Patch。
- 世界内时间真正走动、设定再编辑。
- 线上 Message。
- Key 加密、推送、HEIC、长 RP、第三方 App。

## 关键路径

| 用途 | 路径 |
|---|---|
| 大厅 + 粒子 | `src/features/worlds/WorldHall.tsx`、`hallSea.ts`、`HallSeaCanvas.tsx`、`src/styles/app.css`、`tokens.css` |
| 落盘 | `src/features/worlds/persistCreatedWorld.ts`、`CreateWorld.tsx` |
| 世界内 | `WorldDesktop.tsx`、`src/styles/world-desktop.css`、`src/data/appInstalls.ts` |
| 主题 | `src/services/theme/theme.ts`（`applyWorldTheme`） |
| 决策 | `DECISIONS.md` 「世界桌面、应用安装与美化」 |
| 大厅原型 | `G:\全新工具区域\world-hall-v2.html` |

## 约束

- 只写 `G:\全新工具区域\K(-t)`。
- 不改 `WHEN-I-with-U`。
- 图形只用 SVG；主题吃 CSS 变量；AI 不得生成可执行样式。
- 创建页字段已验收，禁止擅自加步骤。
