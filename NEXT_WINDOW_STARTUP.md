# K(−t) 下一窗口启动包｜2026-12-14 下午

**上一窗 Message 复盘与刻度栏已 push。** 存档：`SESSION-2026-12-14-信息刻度收口.md`。远端：`8226e31`。

本窗只做用户点名的四件事。不要开记忆系统，不要改创建向导，不要发明星空壳，不要把信息 App 主路径推倒重来。

先读：

1. `SESSION-2026-12-14-信息刻度收口.md`
2. 本启动包（下面四条就是需求原文）
3. 参考 HTML（只借鉴视觉与结构，不要抄成单文件巨页）
4. `DECISIONS.md`（冲突时以本包为准）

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

## 已经在 main 上（不要重做）

- `5985853` 多窗与复盘交互
- `c59a023` Dexie transaction CI
- `8226e31` 刻度发送方式、纸盒礼物

聊天室设置若要按参考重排，可以动 `ChatSettings`，但不要重开刻度栏/礼物。

## 本窗要做（按用户原文，四条）

### 1. 唤醒加载页要播完再进大厅

现在大约 3 秒就放行，动画却更长。

先看：`src/app/App.tsx`（`MIN_LOADING_MS = 3000`）、`src/features/loading/awakeningLoader.ts`（时间轴约到 `END = 8.2`）、`AwakeningLoading.tsx`。对齐 `视觉参考/awakening-loader-v3.html`：**等这一套播完（或用户可跳过）再进大厅**，不要用全局 3 秒一刀切。尊重减少动态。No-001 量子回响不要被带坏。

### 2. 商店改点阵弥散、拉开信息和世界、身份和光锥单独美化

- 背景现在是朦胧弥散，改成**点阵风格**的弥散，不要高斯光晕那种。
- 漂浮 App：信息和世界的顶/底叠在一起，**拉开距离**。
- **身份**单独美化（参考 `视觉参考/意识之海 · 手写身份.html`）。
- **光锥**单独美化（先看现有 `storeIcons` / 图钉图标；没有完整参考时只把图标与店内卡片做清楚，不要发明整套产品）。

路径：`src/features/worlds/WorldStore.tsx`、`storeIcons.tsx`、`src/styles/world-desktop.css`（`store-glow` / `store-orb` / `store-grid`）。

### 3. 滑到「已钉入」就是底，不能再拖

商店滑到「已钉入」档案区就是这一页的底。后面不要空白、不要橡皮筋再拖、不要露出桌面。锁住滚动范围。

### 4. 世界 App、聊天室设置跟新参考

| 产品 | 参考（工作区，只读） | 代码入口 |
|---|---|---|
| 世界 App | `G:\全新工具区域\视觉参考\意识之海 · 世界信息.html` | 桌面「世界」入口；先在仓库定位，不要新建第二套世界编辑 |
| 聊天室设置 | `G:\全新工具区域\视觉参考\意识之海_窗口设置_v2.html` | `src/features/message/ChatSettings.tsx`、`ChatRoom` |

世界信息：海报上拆字（墨块 / 描边 / 半调）；标签填名称、纪年、规则、地点、居民、线索；推杆与可拖图形。**按参考做视觉与信息架构，不要擅自加未确认字段。** 创建向导不要改。

窗口设置：大标题「这扇窗想怎么亮着」；输入提示、背景（半调点阵 / 黑白 / 原图 + 蒙版）、打字指示器（乱码解码 / 逐字 / 方块跳格）、轮播文案；预览屏；清除记录 / 删除窗口（删除需打「删除」）。本窗已有 placeholder、背景、皮肤、清记录、删窗——**按参考重排与美化**。打字新皮肤以参考里的三种为准。未讨论的主动消息 / 气泡 CSS / MCP 仍然不要出现。

## 不要顺手做

- 记忆系统本体。
- 星空壳、大厅大改、创建向导步骤。
- 真图真语音发送、识别、生图 API。
- 把 Message 刻度栏推倒重来（除非设置页参考强制碰到）。
- 为引入 Motion-Primitives 去装 Tailwind。
- Bencho 付费组件、平时粒子特效（裂缝揭晓才用，本窗不是裂缝）。

## 关键路径

| 用途 | 路径 |
|---|---|
| 加载闸门 | `src/app/App.tsx` |
| 唤醒加载 | `src/features/loading/awakeningLoader.ts`、`AwakeningLoading.tsx` |
| 商店 | `WorldStore.tsx`、`storeIcons.tsx`、`world-desktop.css` |
| 世界 App | 桌面 world info 入口（先定位） |
| 聊天设置 | `src/features/message/ChatSettings.tsx` |
| 参考 | `G:\全新工具区域\视觉参考\` 下上述 HTML |

## 做完怎么交接

- 更新本启动包；写新 `SESSION-*.md`。
- 若要 push：先列出包含/不包含，等人点头。
