# K(−t) 世界创建页面｜AI 交接文档

> 用途：将 K(−t) 项目和“世界创建页面视觉重制”交接给另一个 AI。
> 
> 项目位置：`G:\全新工具区域\K(-t)`
> 
> 当前日期：2026-12-05

## 1. 项目介绍

K(−t) 是一个以“独立世界”为容器的私密角色陪伴 PWA。

用户可以拥有多个彼此隔离的世界。每个世界拥有独立的：

- 世界背景、时代、地点、规则和时间设定
- 世界内的用户身份
- 角色与角色关系
- Message 会话和消息
- 主题、视觉风格和本地数据

第一版技术栈：

- React
- Vite
- TypeScript
- Dexie / IndexedDB
- PWA
- Motion for React（后续动效继续使用）

第一版产品边界：

1. 加载页
2. 世界大厅／主界面
3. 设置页
4. 世界创建
5. Message 只做线上 1 对 1 聊天

以下内容暂不属于第一版核心实现：

- 线下邀约
- 长 RP
- MCP 工具执行环境
- AI 表情反应
- 语音或视频通话
- 自动云端业务数据库

## 2. 当前项目状态

已经存在：

- React + Vite + TypeScript PWA 骨架
- Dexie 本地数据层
- 加载页，固定至少 3 秒
- 世界大厅第一轮视觉实现
- 设置页第一轮视觉实现
- 世界创建页第一轮视觉交互原型
- AI 主 API、备用 API 和 `/models` 获取模型设置
- 全局主题颜色系统
- 世界生成内容 Schema 和 Prompt 契约
- GitHub Pages 相关基础配置

世界创建页目前的定位是：

- 已有视觉和交互草案
- 仍未进入正式世界保存流程
- 生成按钮和局部重生成目前主要是交互模拟
- 不要在没有用户确认的情况下扩展最终创建步骤

当前视觉修正重点：

- 参考 `G:\全新工具区域\意识之海_创造世界_原型_v2.html`
- 保留点、线、面作为装饰性视觉语言
- 不要把点、线、面解释成用户必须理解的产品模型
- 不要恢复截图中“世界结构图 + 图例 + 说明文字”的教学式区域
- 继续保留原型式动态背景、路径、星点、几何装饰、生成扫描和底部 dock
- 所有主色必须读取主题变量

## 3. 产品规则与不可违反的约束

### 世界创建

已经确认：

- 用户先选择“角色生成世界”或“世界生成角色”。
- “角色生成世界”支持多个角色作为种子。
- “世界生成角色”只产生候选角色，不能自动正式加入。
- 生成结果是草案，用户确认后才能保存正式世界。
- 用户可以编辑、保留、删除或局部重新生成内容。
- 用户身份可以最后填写。
- 进入世界后仍然可以修改世界背景、规则、时间和视觉设定。

尚未锁定：

- 最终创建向导分几步
- 哪些字段必填
- 身份到底在确认前还是进入世界后填写
- 自定义日历的完整编辑体验
- 生成结果的最终确认布局

### 数据隔离

- 所有世界对象必须带 `worldId`。
- 角色私有资料必须带 `worldId + characterId`。
- 会话内容必须带 `worldId + characterId + conversationType + sessionId`。
- 角色记忆、角色世界书和角色知识库不能跨角色读取。
- 世界共享背景不等于每个角色都知道的事实。
- 世界生成内容可以作为后续 AI 的共享世界背景，但不能自动替代角色私有记忆。

### 视觉与主题

- 全局主题至少包含：底色、强调色、字色。
- 主题通过 `--paper`、`--accent`、`--ink`、`--ink-muted`、`--line` 等 CSS 变量提供。
- 设置页可以修改主题并实时保存到本地 Dexie。
- 主界面、设置页、世界创建页和后续网页必须读取统一主题变量。
- 不要在新页面中写死主色。
- 图形使用 SVG 或 CSS 几何，不使用 Emoji 或 Unicode 字符代替图标。
- 动效需要支持 `prefers-reduced-motion`。

## 4. 世界创建视觉目标

参考文件：

`G:\全新工具区域\意识之海_创造世界_原型_v2.html`

原型的核心语言：

- 米白纸张底
- 黑色正文和结构线
- 红色强调线、强调点和状态
- 中文衬线大标题
- Inter Tight / Noto Sans SC 正文
- Space Mono 元信息
- Bodoni Moda 或类似斜体英文字体
- 左侧步骤轨道
- 顶部品牌与时间
- 主体大标题、任务黑条、输入区、方向选择卡
- 流动路径、点位、几何面、环形轨迹、噪点和纸张网格
- 底部操作 dock

重要区分：

点线面是视觉装饰语言，不是用户需要学习的产品模型。可以出现几何面、路径线、点位和红色线条，但不应附加“面代表地点、线代表规则、点代表角色”这类解释，除非未来用户明确要求重新加入产品说明。

## 5. 当前世界生成代码说明

### `src/features/worlds/CreateWorld.tsx`

世界创建页面入口。

当前包含：

- 世界先／角色先方向选择
- 世界种子或角色种子输入
- 世界生成草案编辑
- 用户输入／AI 补全／用户修改来源标签
- 候选角色选择、编辑、删除、重新生成
- 用户身份待确认区
- 确认前不保存正式世界的提示
- 原型式动态背景和底部操作区

修改该文件时：

- 保留交互状态和产品边界。
- 不要直接写入 `db.worlds`。
- 不要自行新增最终创建步骤。
- 不要把视觉装饰写成产品解释。

### `src/features/worlds/worldGeneration.ts`

世界生成内容契约。

包含：

- `WorldGenerationMode`
- `WorldDraft`
- `WorldGenerationRequest`
- `WorldContext`
- `toWorldContext()`
- `buildWorldContextPromptBlock()`
- `buildWorldGenerationPrompt()`

这个文件是生成内容和后续 AI 上下文的依据。视觉 AI 不应随意改动其中的数据结构。

### `src/styles/app.css`

全局页面样式和页面视觉实现。

世界创建相关样式主要使用：

- `.world-prototype-page`
- `.prototype-top`
- `.prototype-rail`
- `.prototype-stage`
- `.prototype-main`
- `.prototype-task`
- `.prototype-directions`
- `.prototype-seed-box`
- `.prototype-ambient-*`
- `.prototype-geometry-*`
- `.prototype-dock`

新增颜色应使用主题变量或主题派生变量。

### `src/styles/tokens.css`

全局基础主题 token：

- `--paper`
- `--ink`
- `--ink-muted`
- `--accent`
- `--line`
- `--surface`
- 字体变量
- 页面边距和形状变量

### `src/services/theme/theme.ts`

全局主题类型、默认主题、颜色校验和 CSS 变量应用逻辑。

不要绕过 `applyTheme()` 直接操作页面主题。

### `src/features/settings/SettingsPage.tsx`

设置页。

当前可以修改：

- 底色
- 强调色
- 字色

也包含主 API、备用 API、模型列表、备份和扩展接口预留区。

### `src/data/settingsRepository.ts`

本地设置仓储。

包含：

- 通用 `readSetting()` / `writeSetting()`
- AI Endpoint 设置读取和写入
- 主题设置读取和写入

### `src/app/App.tsx`

应用路由和应用壳。

当前路由：

- `/`
- `/world/new`
- `/settings`

`ThemeSync` 在应用加载后读取本地主题并应用到根节点。

### `src/features/worlds/WorldHall.tsx`

世界大厅／主界面。主界面视觉使用全局主题变量，暂时没有进入世界后的内部手机页面。

### `src/features/worlds/worldShapes.tsx`

世界大厅中使用的 SVG 形体素材和形体渲染。

### `src/features/loading/LoadingScreen.tsx`

加载页和数据库打开失败时的重试状态。

### `src/data/db.ts`

Dexie 数据库 schema 和实体类型。

包含世界、身份、角色、会话、消息、记忆、世界书、知识库、媒体和设置表。

### `src/data/worldRepository.ts`

世界列表和正式世界创建的仓储。目前正式世界保存接口仍然很基础。

### `src/data/scopedRepository.ts`

会话作用域校验、近期消息读取、角色私有资料检索。

### `src/data/backup.ts`

本地数据 JSON 备份导出和导入。

### `src/data/dataMaintenance.ts`

数据库维护和孤立媒体清理。

### `src/services/media/imageStorage.ts`

图片 Blob、缩略图、尺寸限制和对象 URL 相关逻辑。

### `src/services/media/useImageObjectUrl.ts`

图片对象 URL 的 React 生命周期管理。

### `src/components/SvgIcon.tsx`

项目通用 SVG 图标组件。

### `src/components/AmbientSvgMark.tsx`

世界大厅空状态和环境 SVG 装饰组件。

### `src/main.tsx`

React 入口、全局样式加载和生产环境 Service Worker 注册。

### `public/manifest.webmanifest`

PWA manifest。

### `public/sw.js`

Service Worker 静态资源缓存基础逻辑。

### `vite.config.ts`

Vite、React 和 Pages 构建相关配置。

### `package.json`

依赖与脚本。构建命令是：

```sh
npm run build
```

当前项目没有提交 `package-lock.json`，不要擅自改变依赖策略。

## 6. 交给另一个 AI 的文件清单

### 必须提供

如果目标是“只把世界创建页面美化做好”，至少提供以下文件：

1. `G:\全新工具区域\意识之海_创造世界_原型_v2.html`
2. `G:\全新工具区域\K(-t)\AGENTS.md`
3. `G:\全新工具区域\K(-t)\MASTER_PLAN.md`
4. `G:\全新工具区域\K(-t)\DECISIONS.md`
5. `G:\全新工具区域\K(-t)\EXECUTION_PLAN.md`
6. `G:\全新工具区域\K(-t)\WORLD-CREATION-PLAN.md`
7. `G:\全新工具区域\K(-t)\src\features\worlds\CreateWorld.tsx`
8. `G:\全新工具区域\K(-t)\src\styles\app.css`
9. `G:\全新工具区域\K(-t)\src\styles\tokens.css`
10. `G:\全新工具区域\K(-t)\src\services\theme\theme.ts`
11. `G:\全新工具区域\K(-t)\src\features\worlds\worldGeneration.ts`
12. `G:\全新工具区域\K(-t)\src\app\App.tsx`
13. `G:\全新工具区域\K(-t)\package.json`

### 建议同时提供

如果另一个 AI 需要理解页面如何进入或如何保持主题一致，再提供：

- `src/main.tsx`
- `src/features/settings/SettingsPage.tsx`
- `src/data/settingsRepository.ts`
- `src/features/worlds/WorldHall.tsx`
- `src/components/SvgIcon.tsx`
- `src/components/AmbientSvgMark.tsx`

### 不需要提供给纯视觉美化任务

除非另一个 AI 明确要修改数据或消息架构，否则不必提供：

- `src/data/db.ts`
- `src/data/scopedRepository.ts`
- `src/data/backup.ts`
- `src/data/dataMaintenance.ts`
- `src/services/media/*`
- `src/features/loading/LoadingScreen.tsx`
- `src/features/worlds/worldShapes.tsx`
- `public/sw.js`

## 7. 交给另一个 AI 时建议附带的任务说明

可以直接把下面这段和上述文件一起交给另一个 AI：

```text
请在这个 React + Vite + TypeScript + Dexie PWA 项目中，按照
G:\全新工具区域\意识之海_创造世界_原型_v2.html
重新制作世界创建页面的视觉效果。

要求：
1. 视觉优先参考原型，而不是自行设计成通用后台或普通表单页面。
2. 保留点、线、面、路径、星点、几何面和动态轨迹作为装饰语言，但不要把它们解释成用户需要理解的产品模型，也不要添加教学图例。
3. 对齐原型的米白纸张底、黑灰红配色、标题比例、步骤轨道、任务黑条、方向卡、输入区和底部操作 dock。
4. 补回原型中的动态背景、线条流动、点位脉冲、生成扫描和绘制过渡。
5. 所有颜色必须读取 --paper、--accent、--ink、--ink-muted、--line 或主题派生变量，不能写死页面主色。
6. 保留现有 React 结构、路由、主题系统和 WorldGeneration 内容契约。
7. 不要修改 Message、设置页、Dexie 正式保存逻辑或 WHEN-I-with-U。
8. 不要自行增加尚未确认的世界创建步骤、字段或正式确认流程。
9. 支持移动端和 prefers-reduced-motion。
10. 修改后列出文件、视觉变化、保留的交互、未完成验证；不要安装依赖，不要提交或推送。
```

## 8. 当前交接边界

另一个 AI 负责的是“世界创建页面视觉实现和美化”，不是重新定义产品。

它不应该：

- 重写世界生成 Schema
- 修改 AI 上下文隔离规则
- 把草案直接保存成正式世界
- 自行设计完整创建向导
- 修改主题数据结构
- 修改 Message 架构
- 修改 `WHEN-I-with-U`
- 安装依赖或推送 Git

完成视觉修改后，主负责人需要检查：

- 页面是否仍能进入 `/world/new`
- 主题颜色是否实时生效
- 动效是否尊重减少动态效果偏好
- 移动端是否保持原型层级
- 是否误删了世界生成交互
- 是否引入了硬编码颜色或 Unicode 图标
- 是否需要再进行构建和线上 Pages 检查
