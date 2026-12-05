import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { IDENTITY_OPTIONS, SPEEDS, type IdentityMode } from './worldCreationContent';
import type { CalendarDraft, WorldClock } from './worldCalendar';
import {
  formatRealDate,
  formatRealTime,
  formatWorld,
  monthName,
  monthsOf,
  pad2,
  weekdayName,
  yearLength,
} from './worldCalendar';
import type { Draft, Patch } from './worldDraft';

const rise = (order: number) => ({ '--i': order } as CSSProperties);
/* ───────── 世界时间 ───────── */

type TimeTab = 'era' | 'months' | 'week' | 'special' | 'speed';

const TIME_TABS: { key: TimeTab; label: string }[] = [
  { key: 'era', label: '纪年' },
  { key: 'months', label: '月份' },
  { key: 'week', label: '星期' },
  { key: 'special', label: '特殊日与闰期' },
  { key: 'speed', label: '流速与对应日' },
];

const TIME_MODES: { value: CalendarDraft['mode']; title: string; description: string }[] = [
  { value: 'sync', title: '与现实同步', description: '世界时间就是你的现实时间。角色会在你的深夜说晚安。' },
  { value: 'custom', title: '自己的日历', description: '一套自己的纪年、月份和特殊日，从现实的今天起按流速前进。' },
  { value: 'free', title: '只在我在时走', description: '你进入世界才计时。你离开，世界就停在原地等你。' },
];

export function TimeSection({
  draft,
  patch,
  clock,
  now,
}: {
  draft: Draft;
  patch: Patch;
  clock: WorldClock;
  now: Date;
}) {
  const [tab, setTab] = useState<TimeTab>('era');
  const calendar = draft.calendar;
  const formatted = formatWorld(calendar, clock);
  const months = clock.months ?? monthsOf(calendar, clock.year);

  function updateCalendar(updater: (value: CalendarDraft) => CalendarDraft) {
    patch((current) => ({ ...current, calendar: updater(current.calendar) }));
  }

  const monthGrid = useMemo(() => {
    if (calendar.mode === 'sync') {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      return {
        labels: ['日', '一', '二', '三', '四', '五', '六'],
        offset: first.getDay(),
        cells: Array.from({ length: days }, (_, index) => ({
          day: index + 1,
          today: index + 1 === now.getDate(),
          special: false,
        })),
        title: `${now.getMonth() + 1} 月`,
      };
    }
    const current = months[clock.month] ?? { name: '', days: 30 };
    const week = Math.max(1, calendar.week.length);
    const before = clock.abs - (clock.day - 1);
    return {
      labels: calendar.week.map((name) => Array.from(name)[0] ?? ''),
      offset: ((before % week) + week) % week,
      cells: Array.from({ length: current.days }, (_, index) => ({
        day: index + 1,
        today: index + 1 === clock.day,
        special: calendar.specialDays.some((day) => day.month === clock.month && day.day === index + 1),
      })),
      title: monthName(current.name),
    };
  }, [calendar, clock.month, clock.day, clock.abs, months, now]);

  return (
    <>
      <p className="wf-lead wf-rise" style={rise(0)}>
        世界不必和现实用同一本日历。可以先沿用现实时间，也可以给这个世界一套自己的纪年、月份和特殊日。
      </p>

      <div className="wf-tmode wf-rise" style={rise(1)} role="group" aria-label="时间怎么走">
        {TIME_MODES.map((mode) => (
          <button
            key={mode.value}
            type="button"
            aria-pressed={calendar.mode === mode.value}
            onClick={() => updateCalendar((value) => ({ ...value, mode: mode.value }))}
          >
            <span className="wf-tmode-flow" aria-hidden="true" />
            <b>{mode.title}</b>
            <span>{mode.description}</span>
          </button>
        ))}
      </div>

      <div className="wf-wclock wf-rise" style={rise(2)}>
        <div className="wf-wch">
          <div className="wf-wyear">
            {calendar.era} <em>{clock.year}</em> 年
          </div>
          <div className="wf-wdate">
            <b>{formatted.date}</b>
            <b>{formatted.weekday}</b>
            <span>{formatted.time}</span>
          </div>
        </div>
        <div className="wf-flowcmp" aria-label="流速对比">
          <div className="wf-flowrow">
            <span>现实</span>
            <i className="wf-fx" style={{ '--dur': '2.4s' } as CSSProperties} aria-hidden="true" />
            <b>1 小时</b>
          </div>
          <div className="wf-flowrow is-world">
            <span>世界</span>
            <i
              className="wf-fx"
              style={{ '--dur': `${Math.max(0.4, 2.4 / (calendar.mode === 'custom' ? calendar.speed : 1))}s` } as CSSProperties}
              aria-hidden="true"
            />
            <b>{calendar.mode === 'custom' ? `×${calendar.speed}` : '×1'}</b>
          </div>
        </div>
        <p className="wf-micro">
          <span>
            现实 {formatRealDate(now)} {formatRealTime(now)}
          </span>
          <span>{calendar.mode === 'sync' ? '与现实同步' : calendar.mode === 'custom' ? '自己的日历' : '只在你在时走'}</span>
        </p>
      </div>

      <div className="wf-subh wf-rise" style={rise(3)}>
        <h3>日历细节</h3>
        <span className="wf-tag wf-tag-opt">全部可选，不改也能继续</span>
      </div>

      <div className="wf-tabs" role="tablist" aria-label="时间设置">
        {TIME_TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            onClick={() => setTab(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="wf-tcols">
        <div className="wf-tpanel">
          {tab === 'era' ? (
            <>
              <div className="wf-fld">
                <label htmlFor="wf-era">纪年名称</label>
                <p className="wf-hint">年份前面的那个词，比如「公元」「雨历」「第三纪」。</p>
                <input
                  id="wf-era"
                  className="wf-input"
                  value={calendar.era}
                  onChange={(event) => updateCalendar((value) => ({ ...value, era: event.target.value }))}
                />
              </div>
              {calendar.mode !== 'sync' ? (
                <>
                  <div className="wf-fld">
                    <label htmlFor="wf-year">当前年份</label>
                    <p className="wf-hint">现实的今天，是这个世界的第几年。</p>
                    <input
                      id="wf-year"
                      className="wf-input is-num"
                      type="number"
                      min={1}
                      value={calendar.year}
                      onChange={(event) =>
                        updateCalendar((value) => ({ ...value, year: Math.max(1, Number(event.target.value) || 1) }))
                      }
                    />
                  </div>
                  <div className="wf-fld">
                    <label htmlFor="wf-origin">纪年起点</label>
                    <input
                      id="wf-origin"
                      className="wf-input"
                      value={calendar.origin}
                      placeholder="例如：从第一只纸鹤飞过江算起"
                      onChange={(event) => updateCalendar((value) => ({ ...value, origin: event.target.value }))}
                    />
                  </div>
                </>
              ) : null}
            </>
          ) : null}

          {tab === 'months' ? (
            <>
              <div className="wf-fld">
                <div className="wf-lb">月份与天数</div>
                <div className="wf-mrows">
                  {calendar.months.map((month, index) => (
                    <div className="wf-mrow" key={`m${index}`}>
                      <span className="wf-n">{pad2(index + 1)}</span>
                      <input
                        className="wf-input is-flat"
                        aria-label={`第 ${index + 1} 个月名称`}
                        value={month.name}
                        onChange={(event) =>
                          updateCalendar((value) => ({
                            ...value,
                            months: value.months.map((item, position) =>
                              position === index ? { ...item, name: event.target.value } : item,
                            ),
                          }))
                        }
                      />
                      <input
                        className="wf-input is-flat is-num"
                        aria-label={`第 ${index + 1} 个月天数`}
                        type="number"
                        min={1}
                        value={month.days}
                        onChange={(event) =>
                          updateCalendar((value) => ({
                            ...value,
                            months: value.months.map((item, position) =>
                              position === index ? { ...item, days: Math.max(1, Number(event.target.value) || 1) } : item,
                            ),
                          }))
                        }
                      />
                      <button
                        type="button"
                        className="wf-item-x"
                        aria-label="删除这个月"
                        onClick={() =>
                          updateCalendar((value) => ({
                            ...value,
                            months: value.months.filter((_, position) => position !== index),
                          }))
                        }
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className="wf-lnk"
                  onClick={() =>
                    updateCalendar((value) => ({ ...value, months: [...value.months, { name: '新月', days: 30 }] }))
                  }
                >
                  ＋ 添加一个月
                </button>
                <p className="wf-sum">
                  一年 {yearLength(calendar, 1)} 天
                  {calendar.leap.on ? `，闰年 ${yearLength(calendar, calendar.leap.every)} 天` : ''}
                </p>
              </div>
            </>
          ) : null}

          {tab === 'week' ? (
            <div className="wf-fld">
              <div className="wf-lb">每周几天</div>
              <div className="wf-stepper">
                <button
                  type="button"
                  aria-label="减少"
                  onClick={() =>
                    updateCalendar((value) => ({ ...value, week: value.week.length > 1 ? value.week.slice(0, -1) : value.week }))
                  }
                >
                  −
                </button>
                <output>{calendar.week.length}</output>
                <button
                  type="button"
                  aria-label="增加"
                  onClick={() =>
                    updateCalendar((value) => ({ ...value, week: [...value.week, `第${value.week.length + 1}日`] }))
                  }
                >
                  +
                </button>
              </div>
              <div className="wf-mrows">
                {calendar.week.map((name, index) => (
                  <div className="wf-mrow is-week" key={`w${index}`}>
                    <span className="wf-n">第 {index + 1} 日</span>
                    <input
                      className="wf-input is-flat"
                      aria-label={`第 ${index + 1} 日名称`}
                      value={name}
                      onChange={(event) =>
                        updateCalendar((value) => ({
                          ...value,
                          week: value.week.map((item, position) => (position === index ? event.target.value : item)),
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {tab === 'special' ? (
            <>
              <div className="wf-fld">
                <div className="wf-lb">特殊日</div>
                <p className="wf-hint">节日、纪念日，或会触发事件的日子。角色会记得它们。</p>
                <div className="wf-items">
                  {calendar.specialDays.length > 0 ? (
                    calendar.specialDays.map((day, index) => (
                      <div className="wf-item" key={`sp${index}`}>
                        <input
                          className="wf-input is-flat"
                          aria-label="特殊日名称"
                          value={day.name}
                          onChange={(event) =>
                            updateCalendar((value) => ({
                              ...value,
                              specialDays: value.specialDays.map((item, position) =>
                                position === index ? { ...item, name: event.target.value } : item,
                              ),
                            }))
                          }
                        />
                        <select
                          className="wf-select"
                          aria-label="月份"
                          value={day.month}
                          onChange={(event) =>
                            updateCalendar((value) => ({
                              ...value,
                              specialDays: value.specialDays.map((item, position) =>
                                position === index ? { ...item, month: Number(event.target.value) } : item,
                              ),
                            }))
                          }
                        >
                          {calendar.months.map((month, position) => (
                            <option key={`sm${position}`} value={position}>
                              {monthName(month.name)}
                            </option>
                          ))}
                        </select>
                        <input
                          className="wf-input is-flat is-num"
                          type="number"
                          min={1}
                          aria-label="日"
                          value={day.day}
                          onChange={(event) =>
                            updateCalendar((value) => ({
                              ...value,
                              specialDays: value.specialDays.map((item, position) =>
                                position === index ? { ...item, day: Math.max(1, Number(event.target.value) || 1) } : item,
                              ),
                            }))
                          }
                        />
                        <button
                          type="button"
                          className="wf-item-x"
                          aria-label="删除"
                          onClick={() =>
                            updateCalendar((value) => ({
                              ...value,
                              specialDays: value.specialDays.filter((_, position) => position !== index),
                            }))
                          }
                        >
                          ×
                        </button>
                      </div>
                    ))
                  ) : (
                    <p className="wf-items-empty">还没有特殊日。</p>
                  )}
                </div>
                <button
                  type="button"
                  className="wf-lnk"
                  onClick={() =>
                    updateCalendar((value) => ({
                      ...value,
                      specialDays: [...value.specialDays, { name: '新的特殊日', month: 0, day: 1 }],
                    }))
                  }
                >
                  ＋ 添加一个特殊日
                </button>
              </div>

              <div className="wf-fld">
                <div className="wf-lb">闰期</div>
                <button
                  type="button"
                  className="wf-sw"
                  role="switch"
                  aria-checked={calendar.leap.on}
                  onClick={() => updateCalendar((value) => ({ ...value, leap: { ...value.leap, on: !value.leap.on } }))}
                >
                  <i aria-hidden="true" />
                  每隔几年，多出一段日子
                </button>
                {calendar.leap.on ? (
                  <div className="wf-two">
                    <div>
                      <div className="wf-lb">每隔几年</div>
                      <input
                        className="wf-input is-num"
                        type="number"
                        min={1}
                        aria-label="间隔年数"
                        value={calendar.leap.every}
                        onChange={(event) =>
                          updateCalendar((value) => ({
                            ...value,
                            leap: { ...value.leap, every: Math.max(1, Number(event.target.value) || 1) },
                          }))
                        }
                      />
                    </div>
                    <div>
                      <div className="wf-lb">长度（天）</div>
                      <input
                        className="wf-input is-num"
                        type="number"
                        min={1}
                        aria-label="闰期天数"
                        value={calendar.leap.days}
                        onChange={(event) =>
                          updateCalendar((value) => ({
                            ...value,
                            leap: { ...value.leap, days: Math.max(1, Number(event.target.value) || 1) },
                          }))
                        }
                      />
                    </div>
                    <div>
                      <div className="wf-lb">闰期名称</div>
                      <input
                        className="wf-input"
                        aria-label="闰期名称"
                        value={calendar.leap.name}
                        onChange={(event) =>
                          updateCalendar((value) => ({ ...value, leap: { ...value.leap, name: event.target.value } }))
                        }
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            </>
          ) : null}

          {tab === 'speed' ? (
            <>
              <div className="wf-fld">
                <div className="wf-lb">时间流速</div>
                <div className="wf-big-num">
                  ×
                  <input
                    className="wf-speed-input"
                    type="number"
                    min={0.1}
                    max={100}
                    step={0.1}
                    aria-label="世界时间流速"
                    disabled={calendar.mode !== 'custom'}
                    value={calendar.mode === 'custom' ? calendar.speed : 1}
                    onChange={(event) =>
                      updateCalendar((value) => ({
                        ...value,
                        speed: Math.min(100, Math.max(0.1, Number(event.target.value) || 0.1)),
                      }))
                    }
                  />
                  <small>现实 1 小时 = 世界 {calendar.mode === 'custom' ? calendar.speed : 1} 小时</small>
                </div>
                <input
                  type="range"
                  min={0}
                  max={SPEEDS.length - 1}
                  step={1}
                  aria-label="时间流速"
                  disabled={calendar.mode !== 'custom'}
                  value={Math.max(0, SPEEDS.indexOf(calendar.speed))}
                  onChange={(event) =>
                    updateCalendar((value) => ({ ...value, speed: SPEEDS[Number(event.target.value)] ?? 1 }))
                  }
                />
                <div className="wf-ticks">
                  {SPEEDS.map((speed) => (
                    <span key={speed}>×{speed}</span>
                  ))}
                </div>
                <button
                  type="button"
                  className="wf-sw"
                  role="switch"
                  aria-checked={calendar.pause}
                  onClick={() => updateCalendar((value) => ({ ...value, pause: !value.pause }))}
                >
                  <i aria-hidden="true" />
                  你离开时，世界暂停
                </button>
              </div>

              {calendar.mode !== 'sync' ? (
                <div className="wf-fld">
                  <div className="wf-lb">现实的今天对应</div>
                  <div className="wf-addrow">
                    <span className="wf-anchor-era">
                      {calendar.era} {calendar.year} 年
                    </span>
                    <select
                      className="wf-select"
                      aria-label="对应月份"
                      value={calendar.anchor.month}
                      onChange={(event) =>
                        updateCalendar((value) => ({
                          ...value,
                          anchor: { ...value.anchor, month: Number(event.target.value) },
                        }))
                      }
                    >
                      {calendar.months.map((month, position) => (
                        <option key={`am${position}`} value={position}>
                          {monthName(month.name)}
                        </option>
                      ))}
                    </select>
                    <input
                      className="wf-input is-flat is-num"
                      type="number"
                      min={1}
                      aria-label="对应日"
                      value={calendar.anchor.day}
                      onChange={(event) =>
                        updateCalendar((value) => ({
                          ...value,
                          anchor: { ...value.anchor, day: Math.max(1, Number(event.target.value) || 1) },
                        }))
                      }
                    />
                    <span className="wf-anchor-era">日</span>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
        </div>

        <div className="wf-tprev">
          <div className="wf-cal">
            <div className="wf-cal-head">
              <b>{monthGrid.title}</b>
              <span className="wf-micro">
                <span>
                  {calendar.era} {clock.year} 年
                </span>
                <span>{monthGrid.cells.length} 天</span>
              </span>
            </div>
            <div className="wf-cal-grid" style={{ gridTemplateColumns: `repeat(${monthGrid.labels.length}, 1fr)` }}>
              {monthGrid.labels.map((label, index) => (
                <span className="wf-cal-wd" key={`wd${index}`}>
                  {label}
                </span>
              ))}
              {Array.from({ length: monthGrid.offset }, (_, index) => (
                <span className="wf-cal-void" key={`off${index}`} />
              ))}
              {monthGrid.cells.map((cell) => (
                <span
                  className={'wf-cal-day' + (cell.today ? ' is-today' : '') + (cell.special ? ' is-special' : '')}
                  key={`day${cell.day}`}
                >
                  {cell.day}
                </span>
              ))}
            </div>
          </div>
          <ul className="wf-facts">
            <li>
              <b>世界的一年</b>
              <span>{yearLength(calendar, clock.year)} 天</span>
            </li>
            <li>
              <b>这一天是</b>
              <span>{weekdayName(calendar, clock.weekday)}</span>
            </li>
            <li>
              <b>下一个特殊日</b>
              <span>{calendar.specialDays[0]?.name ?? '还没有'}</span>
            </li>
          </ul>
        </div>
      </div>
    </>
  );
}

/* ───────── 身份 ───────── */

export function SelfSection({ draft, patch }: { draft: Draft; patch: Patch }) {
  const identity = draft.identity;
  const names =
    draft.mode === 'world-to-characters'
      ? draft.selected
          .map((id) => draft.candidates.find((item) => item.id === id)?.name)
          .filter((name): name is string => Boolean(name))
      : draft.seeds.map((seed) => seed.name).filter((name) => name.trim().length > 0);

  function setMode(mode: IdentityMode) {
    patch((current) => ({ ...current, identity: { ...current.identity, mode } }));
  }

  return (
    <>
      <p className="wf-lead wf-rise" style={rise(0)}>
        可以现在决定，也可以留到最后。进入世界之后，第一次需要你出场时，角色会先问你是谁。
      </p>

      <div className="wf-who wf-rise" style={rise(1)} role="radiogroup" aria-label="你的身份">
        {IDENTITY_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={identity.mode === option.value}
            onClick={() => setMode(option.value)}
          >
            <i>{option.tag || '\u00a0'}</i>
            <b>{option.name}</b>
            <span>{option.description}</span>
          </button>
        ))}
      </div>

      {identity.mode !== 'later' ? (
        <div className="wf-two wf-rise" style={rise(2)}>
          <div className="wf-fld">
            <label htmlFor="wf-self-name">称呼</label>
            <input
              id="wf-self-name"
              className="wf-input"
              value={identity.name}
              placeholder="角色怎么叫你"
              onChange={(event) =>
                patch((current) => ({ ...current, identity: { ...current.identity, name: event.target.value } }))
              }
            />
          </div>
          <div className="wf-fld">
            <label htmlFor="wf-self-note">{identity.mode === 'custom' ? '一句话描述你' : '补充一句'}</label>
            <input
              id="wf-self-note"
              className="wf-input"
              value={identity.note}
              placeholder="例如：来渡口寄一封信的人"
              onChange={(event) =>
                patch((current) => ({ ...current, identity: { ...current.identity, note: event.target.value } }))
              }
            />
          </div>
        </div>
      ) : null}

      {names.length > 0 ? (
        <div className="wf-fld wf-rise" style={rise(3)}>
          <div className="wf-lb">你认识谁</div>
          <div className="wf-chips">
            {names.map((name) => (
              <button
                key={name}
                type="button"
                className="wf-chip"
                aria-pressed={identity.knows.includes(name)}
                onClick={() =>
                  patch((current) => ({
                    ...current,
                    identity: {
                      ...current.identity,
                      knows: current.identity.knows.includes(name)
                        ? current.identity.knows.filter((item) => item !== name)
                        : [...current.identity.knows, name],
                    },
                  }))
                }
              >
                {name}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="wf-note wf-rise" style={rise(4)}>
        <b>{identity.mode === 'later' ? '进入后再决定' : '已选定'}</b>
        <p>
          {identity.mode === 'later'
            ? '先以旁观的视角进入。第一次有角色要和你说话时，会出现一张身份卡：自己选，或让 AI 依据当时的剧情提议。'
            : '进入世界之后，身份仍然可以在「世界设定」里修改。'}
        </p>
      </div>
    </>
  );
}
