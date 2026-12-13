# K(−t) 下一窗口启动包｜2026-12-13 晚

**上一窗已做完并会随存档 push。** 存档：`SESSION-2026-12-13-大厅设置与图片地基.md`。

用户明确：**没有点名下一件产品任务。不要自己开 Message / 美化精修 / 星空壳。** 本包只交代怎么接，等人说话。

先读：`SESSION-2026-12-13-大厅设置与图片地基.md`，决策仍以 `DECISIONS.md` 为准。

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

## 已经在 main 上的主路径（不要重做）

- 意识之海：侧边小多边形 → 居中成形；只显示世界名；右上「设置」。
- 进入世界：虚无图钉桌面、商店（意识之海图标 + 图钉展开栏）、美化纸面（精修后置）。
- 图片：入口压缩、真删、备份再压。创建角色图确认后进 `media`。

## 等人点名后再做（建议顺序，不是本窗任务）

1. **线上 Message 最小闭环**（计划里数据地基之后的下一块）：会话列表、文字收发、失败重试；媒体走现成 `imageStorage`。读 `Message-App-第一版功能与上下文计划.md`。
2. 美化精修（用户说过还可以改，先放一边）。
3. 星空壳 / 「有东西的世界」——**必须有参考图**，禁止发明。
4. 身份 / 光锥成图——等图标母版。

## 不要顺手做

- 改创建向导步骤或字段。
- 为身份/光锥编图标。
- 把原图或 Base64 大图塞进 IndexedDB / localStorage。
- 删图只清引用不删 Blob。
- 打开 Vite 却不关。

## 关键路径

| 用途 | 路径 |
|---|---|
| 大厅 | `src/features/worlds/WorldHall.tsx`、`hallSea.ts`、`hallShapes.ts` |
| 图片 | `src/services/media/imageStorage.ts`、`src/data/dataMaintenance.ts` |
| 桌面 / 商店 | `WorldDesktop.tsx`、`WorldStore.tsx`、`src/styles/world-desktop.css` |
| 设置 | `src/features/settings/SettingsPage.tsx` |

## 做完怎么交接

- 更新本启动包；写新 `SESSION-*.md`。
- 若要 push：先列出包含/不包含，等人点头。
