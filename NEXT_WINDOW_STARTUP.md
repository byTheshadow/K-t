# K(−t) 下一窗口启动包｜2026-12-13

**本窗三件已在本地做完**（未 push）。存档：`SESSION-2026-12-13-大厅钉与商店图标.md`。

先读：`SESSION-2026-12-13-进入世界上线.md`，再读本文件。决策仍以 `DECISIONS.md` 为准。

## 当前仓库

- GitHub：`https://github.com/byTheshadow/K-t` · `main` · **`2df396d`**
- 本地：`G:\全新工具区域\K(-t)`
- 远程与本地在存档时已对齐。新改动先本地做；**push 前必须协商本次改了什么**。
- 只写 `K(-t)`。不改 `WHEN-I-with-U`。不在 C 盘装依赖。Vite 用完关掉。

## 本地怎么跑

```
npx vite --host 127.0.0.1 --port 5173
```

打开 `http://127.0.0.1:5173/K-t/`。Git 命令加：

```
git -c safe.directory="G:/全新工具区域/K(-t)"
```

禁止改 git config。

## 本窗口只做这三件（用户原话）

### 1. 「世界诞生后 xxx」与大厅图钉文字重叠 → 把大厅按钮往下挪

现象：进入虚无世界后，右上角 `.clk small`（`世界诞生后 · {纪年 · 历 · 模式}`）和系统图钉 **大厅**（`.np.e0`）叠在一起。

现状（不要猜，按这个改）：

- 文案：`WorldDesktop.tsx` 约 340 行，`clk` 里的 `<small>`。
- 大厅钉：`pins` 里 `id: 'K', cls: 'e0', k: 'hall'`。
- 位置：`world-desktop.css`

```
.e0{left:46%;top:calc(var(--st) + 46px)}
@media (min-width:720px){ .e0{left:70%;top:calc(var(--st) + 54px)} }
.clk small{display:block;margin-top:6px;max-width:42vw}
.top{z-index:4;pointer-events:none}
.np{z-index:5}
```

做法：把 **大厅钉整体下移**（`.e0` 的 `top`），必要时略降 `left`，保证时钟摘要与「大 / 厅」标签分离。不要删「世界诞生后」文案，不要改创建向导。桌面 / 窄屏都要看一眼。红线是按 `.np .pin` 几何画的，挪钉后线会跟着走。

### 2. 大厅按钮无法正常点回大厅

代码意图：`onOpen` 里 `next.k === 'hall'` → `navigate('/')`。`voidDesk.ts` 的 `pointerdown` **已经** 对 `.np` / `.tag` 早退，粒子拖拽不应吃掉标签点击。

更可疑的点（按这个查，不要另发明交互）：

1. **真正带 `onClick` 的是 `.tag`（文字按钮），图钉头 `.pin` 只是 `<i>`。** 用户点钉子本身不会回大厅。应对：`.pin` 也触发同一 `onOpen`，或把整枚 `.np` 做成可点（注意不要和拖星空手势抢事件；继续让 `voidDesk` 忽略 `.np`）。
2. `.tag` 在 `s3`（约 3.3s）前 `opacity:0`，仍可点但像坏了。可考虑更早点亮系统钉，或扩大命中区。
3. 叠字区域：点到时钟那一侧时，`.top` 是 `pointer-events:none`，事件会穿透到舞台 → 变成涟漪而不是回大厅。下移大厅钉后应复查。
4. 回大厅后必须 `applyTheme` 恢复全局主题（`WorldDesktop` 在卸载时已 `readTheme().then(applyTheme)`）。若路由走了但主题还停在世界色，用户会以为没回去——修主题恢复，不要只 `navigate`。

验收：点「大厅」二字、点图钉头，都应到意识之海；世界主题卸掉。

### 3. 商店与虚无世界割裂 → 按新参考复刻图标与质感

用户判断：商店 **没有完整复刻** 参考 HTML；点进去背景空、没噪点/动态，也没延续动态 App icon。虚无桌面有颗粒和粒子场，商店像另一套产品。

两份参考（工作区，不进 git 也没关系，读文件）：

| 用途 | 文件 |
|---|---|
| 商店页构图、红线钉入、HUD | `G:\全新工具区域\视觉参考\应用商店 · 一枚图钉，十二根线.html` |
| **本窗重点：六枚动态图标** | `G:\全新工具区域\视觉参考\意识之海_应用图标组.html` |

图标组已有（把 SVG + 动画迁进 React，吃世界 CSS 变量，尊重 `prefers-reduced-motion`）：

| No | 名 | 动作 |
|---|---|---|
| 001 | 信息 Message | 拆装「信」+ 打字光标 |
| 002 | 日历 Calendar | 拆装日期 + 扫描线（脚本写当天） |
| 003 | 世界 World | 旋转标注件 / 子午圈 |
| 004 | 角色 Character | 扫描 + 时间码 |
| 005 | 红线 Threads | 线本体摆动（关系；产品名是否单列未定，先做图标资产） |
| 006 | 世界时钟 Clock | 刻度 + 实时指针 |

决策里还有 **身份**、**光锥**，图标组没有母版 → **不要编造新图标**。商店目录可先用这六枚成图；身份/光锥可占位并标明待参考。

当前实现差在哪：

- `WorldStore.tsx` 的 `appArt()` 是 100×100 描边几何，不是 200 母版动态 SVG。
- `BUILTIN_APPS` 名称仍是信箱/档案/…，与决策不一致；复刻商店时改成已确认名。
- `.desk-store::after` 虽有一层 feTurbulence，但没有虚无桌面的 canvas 雾/星，也没有参考里的 `.glow` 光团；`mix-blend-mode: overlay` 在浅色世界主题上几乎看不见。商店应 **延续世界纸墨 + 颗粒 + 轻微动态**，不要突然变成干净平面。参考 HTML 的 `body::after` 噪点 opacity ~0.34，图标格 `.t::after` 另有一层。
- 参考商店大字「商店」有拆装模糊动画（`.gt span` / `sp` / `sq`）；现 `store-gt` 是静态的。
- 参考是近黑夜默认；进世界后商店必须跟 **当前世界 token**（`--bg/--fg/--red`），不能写死 `#0b0b0b`。

做法建议（仍只改商店相关）：

1. 把图标组做成可复用组件（例如 `src/features/worlds/storeIcons.tsx`），格子与详情弹层共用同一套 SVG。
2. 商店根节点复用桌面颗粒语言：可见噪点、可选极轻光团；`pointer-events:none`。不要把 `voidDesk` 整场粒子复制进去除非必要。
3. 保留「一枚图钉，十二根线」的漂浮网格与钉入红线交互；图标换成意识之海组。
4. 动画只放 SVG SMIL / CSS / Motion 白名单，禁止把参考里的任意脚本当图标注入。

## 不要顺手做

- 创建向导、星空壳、furnished、壁纸上传、Message 收发、AI JSON Patch、延长加载门闸去跑完唤醒 8.2s（可另开窗）。
- 不要为身份/光锥发明图标。
- 改完用本地 Vite 点：进世界 → 看右上不再叠字 → 点大厅回海 → 开商店看噪点与动态图标。不要只截一张静图。

## 关键路径

| 用途 | 路径 |
|---|---|
| 桌面 HUD / 钉 | `src/features/worlds/WorldDesktop.tsx`、`src/styles/world-desktop.css` |
| 粒子手势（勿误伤点击） | `src/features/worlds/voidDesk.ts` `onDown` |
| 商店 | `WorldStore.tsx`、`world-desktop.css` 的 `.desk-store*` |
| 目录 | `src/data/appInstalls.ts` |
| 主题 | `src/services/theme/theme.ts` |

## 做完怎么交接

- 更新本启动包「已做」；写新 `SESSION-*.md`。
- 若要 push：先列出包含/不包含，等人点头。
