# 工作存档｜2026-12-15 日历地基 + 世界 App 全屏可编辑

> 窗口：日历事件表 / 月+日；世界 App 去掉弹层与点阵顶栏  
> 仓库：`https://github.com/byTheshadow/K-t` · `main`  
> 本地：`G:\全新工具区域\K(-t)`  
> 远端 HEAD 仍是 `853c421`（时间引擎窗 + 本窗都未 push）  
> 下一窗口启动包：`NEXT_WINDOW_STARTUP.md`

## 用户结论（开窗时）

- 先打两件地基：日历 App；世界 App 全屏可编辑。
- 不做光锥整页。Message 主页仍等开口。
- 时间引擎与世界时钟不要重做。

## 做了什么（未 push）

### 日历

- IndexedDB `calendarEvents`（db v6）。主键不是公历字符串，是 `startTick` / `endTick`。
- `src/data/calendarRepository.ts`：用户 / `characterId` 作者、相关角色、全天、简单重复（日/周/月/年，永不或结束日）、改删「仅这次 / 这次及以后」、`occurred` 给光锥预留、`listCalendarEventsForCharacter` 给以后 AI。
- `CalendarApp`：全屏，月格按世界月长与星期；点进日轴（`hoursPerDay`）；今天 = 世界此刻。

### 世界 App

- 不再走 `desk-sheet`。全屏 `wi-app`。
- 删 `.wi-poster` 点阵顶栏。
- 可改：名称、背景、规则（`world.rules`）、地点、线索。`putWorld`。
- 居民只展示；点角色进角色 App 占位页。

## 未完成 / 下一窗

- 光锥仍只是商店入口。
- 角色 App 仍是占位。
- Message 主页未改。
- 浏览器里本窗只跑过 `tsc -b`；自动化进桌面时 5173 被旧进程占着，未能点完日历写入。

## Git

- HEAD 仍 `853c421`。
- 上一窗时间引擎 + 本窗日历/世界 App 都在工作区。push 前列出包含/不包含，等人点头。
