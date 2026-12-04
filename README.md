# K(−t)

一个以独立世界为容器的私密角色陪伴 PWA。

## 当前第一版边界

- 页面闭环：加载页 → 主界面 → 设置 → 创建世界。
- Message 首版只做线上 1 对 1 聊天。
- 世界创建流程仍待讨论，当前页面只作占位，不预设具体步骤。
- 所有世界资料、角色、消息、设置和媒体文件保存在浏览器本地。
- 图片以 IndexedDB Blob 保存；禁止将原图转成 Base64 长字符串保存在 localStorage。
- AI 请求可使用用户配置的 Provider/API Key；请求所需上下文在调用时发送给 Provider，但应用不建立云端业务数据库。
- 线下邀约、长 RP、MCP、AI 表情反应、通话等不进入本次最小闭环。

## 本地开发

```sh
npm install
npm run dev
```

## 目录约定

- `src/app`：应用启动、路由和页面壳。
- `src/features`：按功能域拆分页面与业务逻辑。
- `src/data`：IndexedDB schema、仓储和迁移。
- `src/services/ai`：Provider、上下文构建与回复流程，各模块单一职责。
- `src/services/media`：图片导入、缩略图、对象 URL 生命周期与清理。
- `src/styles`：全局默认主题、token 与响应式基础样式。
- SVG 图形仅使用 SVG；交互动效使用 Motion for React，并支持减少动态效果偏好。

不要把业务代码集中到单个 `aiService`、数据库 helper 或页面组件中。
