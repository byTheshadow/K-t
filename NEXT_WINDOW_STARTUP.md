# K(−t) 下一窗口启动包

## 当前仓库

- GitHub 仓库：`https://github.com/byTheshadow/K-t`
- 本地项目：`G:\全新工具区域\K(-t)`
- 当前分支：`main`
- 最近提交：`d558896 Fix CI typecheck errors`
- 项目内容已作为仓库根目录推送。

## 当前构建状态

- GitHub Actions 的 CI 已通过用户确认。
- CI 文件：`.github/workflows/ci.yml`
- CI 当前执行 `npm install` 和 `npm run build`。
- 目前还没有提交 `package-lock.json`；后续依赖稳定后应固定 lockfile，并将 CI 改为 `npm ci`。
- 本地不安装依赖，不在 C 盘创建项目内容；构建以 GitHub Actions 为主要验证环境。

## GitHub Pages 状态

- 当前 workflow 只负责构建检查，不负责部署 Pages。
- GitHub Pages 还没有可见网页，不代表应用代码没有推送成功。
- 后续需要新增 Pages 部署 workflow，构建 `dist` 并使用 Pages artifact 部署。
- GitHub 仓库的 Pages Source 需要设置为 `GitHub Actions`。

## 已完成内容

### 启动和加载页

- 启动流程通过 `LoadingScreen` 主题 ID 选择加载页。
- 当前主题为 `quantum-001`，对齐 `K-minus-t-loading-minimal.html` 的方向。
- 后续加载页应继续以主题注册表扩展，不能把新加载页逻辑堆回 `App.tsx`。
- 数据库打开失败时沿用加载页主题并显示错误与重试入口。

### 主界面

- 没有世界时只显示“意识之海”空状态。
- 每个已存在的世界才对应一个可变形体。
- 已准备 5 个可复用 SVG 形体素材：Orbit、Prism、Tide、Lattice、Bloom。
- 当前支持点击、左右滑动和左右方向键选择世界。
- 形体素材不等于预置世界，不得在没有世界记录时显示。

### 数据地基

- Dexie v2 在 v1 上增量追加表和索引，保留旧数据表。
- 已建立世界、身份、角色、会话、消息、记忆、角色世界书、知识库和媒体表。
- 会话作用域校验 `worldId + characterId + conversationType + sessionId`。
- 私有资料按角色和世界隔离，并按命中程度和数量限制检索。
- 图片使用 IndexedDB Blob、缩略图和对象 URL；URL 切换和卸载时会释放。
- 已有世界删除、孤立媒体清理和 JSON 备份模块。
- 备份恢复要求调用方显式确认替换当前本地数据。

## 仍未完成

- Pages 构建和部署 workflow。
- `package-lock.json` 和 CI 的 `npm ci` 切换。
- 设置页需要继续对齐 `settings-v3.html`，但只实现已经确认的产品能力。
- 主界面进入世界后的内部页面仍未实现。
- 世界创建流程仍然不能自行实现，必须等待用户提供视觉原型并共同确认步骤、字段和结果呈现。
- Message 线上 1 对 1 聊天尚未进入实现阶段。

## 不得自行假设的内容

- 世界创建具体步骤、字段、布局和 AI 生成确认流程。
- 世界生成角色的候选编辑流程。
- 自定义日历的最终编辑交互。
- API Key 加密方案、后台推送边界和 Provider 隐私提示。
- 长 RP、线下邀约和其他扩展能力。

## 下一窗口建议顺序

1. 读取 `AGENTS.md`、`MASTER_PLAN.md`、`DECISIONS.md`、`EXECUTION_PLAN.md` 和本文件。
2. 增加 GitHub Pages 部署 workflow，并确认 `dist` 的入口结构。
3. 处理 Pages 下的 Vite base path 和 PWA Service Worker 路径。
4. 在不改变世界创建流程的前提下，继续修正加载页和主界面细节。
5. 等用户提供世界创建视觉原型后，再讨论并锁定创建流程。

## 工作位置约束

- 所有项目代码、文档、原型、workflow 和生成文件只能放在 `G:\全新工具区域\K(-t)`。
- 不要修改 `WHEN-I-with-U`。
- 不要在 C 盘创建项目内容或下载依赖。
- 每次工作结束都报告修改文件、完成项、未完成项、验证结果和等待用户决定的事项。
