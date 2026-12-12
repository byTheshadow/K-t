import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { IDENTITY_OPTIONS, SPEEDS, type IdentityMode } from './worldCreationContent';
import type { CalendarDraft, CalendarFace, WorldClock } from './worldCalendar';
import {
  applyCalendarFace,
  calendarFaceOf,
  formatEraYear,
  formatRealDate,
  formatRealTime,
  formatWorld,
  monthName,
  monthsOf,
  pad2,
  weekdayName,
  worldNow,
  yearLength,
} from './worldCalendar';
import type { Draft, Patch } from './worldDraft';
import { SvgIcon } from '../../components/SvgIcon';

const rise = (order: number) => ({ '--i': order } as CSSProperties);

type TimeTab = 'era' | 'months' | 'week' | 'special' | 'speed';

const TIME_MODES: {
  value: CalendarDraft['mode'];
  title: string;
  use: string;
  description: string;
}[] = [
  {
    value: 'sync',
    title: '跟现实一样',
    use: '现代、都市，或不想另做日历',
    description: '日期、星期、钟表都跟着你的设备走，流速 ×1。选这个就不用再配下面的项目。',
  },
  {
    value: 'custom',
    title: '自建一套日历',
    use: '架空史、奇幻、有自己纪年的世界',
    description: '可以改纪年、月份、星期和流速。先保持默认也完全没问题。',
  },
  {
    value: 'free',
    title: '只在你进入时走',
    use: '不想错过角色的日常',
    description: '你在这个世界里时时间才推进；离开后世界时间停住，等你回来。',
  },
];

const TIME_FACES: {
  value: CalendarFace;
  kicker: string;
  title: string;
  latin: string;
  note: string;
}[] = [
  {
    value: 'gregorian',
    kicker: '地球',
    title: '公历',
    latin: 'Civil Year',
    note: '日子就是你设备上的今天。现代、都市最省事。',
  },
  {
    value: 'guofeng',
    kicker: '地球流速',
    title: '古风',
    latin: 'Reign Years',
    note: '年号、正月、时辰。一年仍按地球月长走，只是写得像旧历。',
  },
  {
    value: 'xihuan',
    kicker: '地球流速',
    title: '西幻',
    latin: 'Third Age',
    note: '纪元、七曜、霜铸月。钟还是地球那么快，年份可以停在过去。',
  },
  {
    value: 'custom',
    kicker: '自拟',
    title: '自拟',
    latin: 'Open Rule',
    note: '月名、星期、流速都自己定。从空白规则往上改。',
  },
];

const TIME_TOPICS: { key: TimeTab; ask: string; hint: string }[] = [
  { key: 'era', ask: '年份怎么写？', hint: '纪年会显示在数字前面，例如「新历 12 年」。留空就只显示年份。' },
  { key: 'months', ask: '一年有几个月？', hint: '默认 12 个月，和现实一样。可以改名称或天数。' },
  { key: 'week', ask: '一周有几天？', hint: '默认 7 天。可以改成天、候、旬等任何周期。' },
  { key: 'special', ask: '有没有节日或闰期？', hint: '全部选填。没有节日也可以直接跳过。' },
  { key: 'speed', ask: '过得比现实快还是慢？', hint: '只在「自建日历」时生效。×2 表示现实 1 小时，世界过 2 小时。' },
];

function speedLine(calendar: CalendarDraft): string {
  if (calendar.mode === 'sync' || calendar.mode === 'free' || calendar.speed === 1) {
    return '世界时间和现实一样快。';
  }
  if (calendar.speed > 1) {
    return `现实过 1 小时，世界过 ${calendar.speed} 小时。`;
  }
  return `现实过 1 小时，世界只过 ${calendar.speed} 小时。`;
}

function pauseLine(calendar: CalendarDraft): string {
  if (calendar.mode === 'free' || calendar.pause) return '你离开这个世界后，时间会停住等你。';
  return '你离开之后，世界时间仍按规则继续走。';
}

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
  const [openTopic, setOpenTopic] = useState<TimeTab | null>(null);
  const calendar = draft.calendar;
  const face = calendarFaceOf(calendar);
  const formatted = formatWorld(calendar, clock);
  const months = clock.months ?? monthsOf(calendar, clock.year);
  const showCustom = calendar.mode !== 'sync';
  const originMs = useMemo(() => {
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return midnight.getTime();
  }, [now]);

  const facePreviews = useMemo(() => {
    return TIME_FACES.map((item) => {
      const sample = applyCalendarFace(calendar, item.value, now);
      const sampleClock = worldNow(sample, originMs, now.getTime());
      return { ...item, sample: formatWorld(sample, sampleClock) };
    });
  }, [calendar, now, originMs]);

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

  const closestSpeedIndex = useMemo(() => {
    let best = 0;
    let bestDiff = Infinity;
    SPEEDS.forEach((value, idx) => {
      const diff = Math.abs(value - calendar.speed);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = idx;
      }
    });
    return best;
  }, [calendar.speed]);

  const visibleTopics = TIME_TOPICS.filter((topic) => {
    if (topic.key === 'speed') return calendar.mode === 'custom' && face === 'custom';
    return showCustom;
  });

  return (
    <>
      <p className="wf-lead wf-rise" style={rise(0)}>
        先选时间<strong>怎么走</strong>，再选日子<strong>怎么写</strong>。古风和西幻只换称呼与年份，流速默认仍跟地球一样。
      </p>

      <p className="wf-time-q wf-rise" style={rise(1)}>
        <span>01</span>
        这个世界的时间，跟着什么走？
      </p>

      <div className="wf-tmode wf-rise" style={rise(2)} role="radiogroup" aria-label="时间运行模式">
        {TIME_MODES.map((mode) => (
          <button
            key={mode.value}
            type="button"
            role="radio"
            aria-checked={calendar.mode === mode.value}
            aria-pressed={calendar.mode === mode.value}
            onClick={() => {
              updateCalendar((value) => {
                if (mode.value === 'sync') return applyCalendarFace({ ...value, mode: 'sync' }, 'gregorian', now);
                return {
                  ...value,
                  mode: mode.value,
                  pause: mode.value === 'free' ? true : value.pause,
                  face: mode.value === 'custom' && calendarFaceOf(value) === 'gregorian' ? 'custom' : calendarFaceOf(value),
                };
              });
              setOpenTopic(mode.value === 'sync' ? null : 'era');
            }}
          >
            <span className="wf-tmode-flow" aria-hidden="true" />
            <b>{mode.title}</b>
            <em>{mode.use}</em>
            <span>{mode.description}</span>
          </button>
        ))}
      </div>

      <p className="wf-time-q wf-rise" style={rise(3)}>
        <span>02</span>
        日子写成哪一种样子？
      </p>

      <div className="wf-faces wf-rise" style={rise(4)} role="radiogroup" aria-label="日历写法">
        {facePreviews.map((item) => (
          <button
            key={item.value}
            type="button"
            className={'wf-face is-' + item.value}
            role="radio"
            aria-checked={face === item.value}
            onClick={() => {
              updateCalendar((value) => applyCalendarFace(value, item.value, now));
              setOpenTopic(item.value === 'gregorian' ? null : 'era');
            }}
          >
            <i>{item.kicker}</i>
            <b>{item.title}</b>
            <em>{item.latin}</em>
            <strong>
              {item.sample.year}
              <span>{item.sample.date}</span>
              <span>{item.sample.time}</span>
            </strong>
            <p>{item.note}</p>
          </button>
        ))}
      </div>

      <div className="wf-time-readout wf-rise" style={rise(5)}>
        <span className="wf-time-readout-kicker">用一句话说</span>
        <p>
          现实现在是 {formatRealDate(now)} {formatRealTime(now)}，对应世界的
          <strong>
            {formatted.year} {formatted.date} {formatted.weekday}
          </strong>
          。{speedLine(calendar)}
          {pauseLine(calendar)}
        </p>
      </div>

      <div className={'wf-wclock wf-rise is-' + face} style={rise(6)} data-face={face}>
        <div className="wf-wch">
          <div className="wf-wyear">{formatted.year}</div>
          <div className="wf-wdate">
            <b>{formatted.date}</b>
            <b>{formatted.weekday}</b>
            {face === 'guofeng' ? (
              <span className="wf-shichen">
                {formatted.time}
                <small>{formatted.civil}</small>
              </span>
            ) : (
              <span>{formatted.time}</span>
            )}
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
              style={{ '--dur': `${Math.max(0.4, 2.4 / (calendar.mode === 'custom' && face === 'custom' ? calendar.speed : 1))}s` } as CSSProperties}
              aria-hidden="true"
            />
            <b>{calendar.mode === 'custom' && face === 'custom' ? `×${calendar.speed}` : '×1 · 地球'}</b>
          </div>
        </div>
      </div>

      <div className="wf-tcols wf-rise" style={rise(7)}>
        <div className="wf-tpanel">
          {calendar.mode === 'sync' && face === 'gregorian' ? (
            <div className="wf-time-plain">
              <b>公历 · 无需再配置</b>
              <p>月份、星期和钟表都跟随设备。若要古风或西幻，回到上面换一种写法即可，流速仍是地球的 ×1。</p>
            </div>
          ) : (
            <>
              <div className="wf-subh">
                <h3>{face === 'guofeng' || face === 'xihuan' ? '年号与细节可改' : '还想改日历的话'}</h3>
                <span className="wf-tag wf-tag-opt">全部可选</span>
              </div>
              <p className="wf-hint">
                {face === 'guofeng'
                  ? '已套上正月、时辰和几个节令。年号默认为「永安」，改成你世界里的年号即可。月份长短仍跟地球一样。'
                  : face === 'xihuan'
                    ? '已套上纪元、七曜和霜铸月这一路名字。年份默认为第三纪元 384，可改成你设定里的过去。流速仍是地球的 ×1。'
                    : '默认已经是现实的 12 个月和 7 天一周。点开一条再改，不点也没关系。'}
              </p>
              <div className="wf-time-topics">
                {visibleTopics.map((topic) => {
                  const open = openTopic === topic.key;
                  return (
                    <section key={topic.key} className={'wf-time-topic' + (open ? ' is-open' : '')}>
                      <button
                        type="button"
                        className="wf-time-topic-head"
                        aria-expanded={open}
                        onClick={() => setOpenTopic(open ? null : topic.key)}
                      >
                        <span>{topic.ask}</span>
                        <small>{open ? '收起' : '展开'}</small>
                      </button>
                      {open ? (
                        <div className="wf-time-topic-body">
                          <p className="wf-hint">{topic.hint}</p>
                          {topic.key === 'era' ? (
                            <>
                              <div className="wf-fld">
                                <label htmlFor="wf-era">纪年名称</label>
                                <input
                                  id="wf-era"
                                  className="wf-input"
                                  value={calendar.era}
                                  placeholder="可留空，例如「新历」"
                                  onChange={(event) => updateCalendar((value) => ({ ...value, era: event.target.value }))}
                                />
                              </div>
                              <div className="wf-fld">
                                <label htmlFor="wf-year">今天对应世界的第几年</label>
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
                                <label htmlFor="wf-era-origin">纪年从哪件事开始（选填）</label>
                                <input
                                  id="wf-era-origin"
                                  className="wf-input"
                                  value={calendar.origin}
                                  placeholder="可留空"
                                  onChange={(event) => updateCalendar((value) => ({ ...value, origin: event.target.value }))}
                                />
                              </div>
                            </>
                          ) : null}

                          {topic.key === 'months' ? (
                            <div className="wf-fld">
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
                                      disabled={calendar.months.length <= 1}
                                      onClick={() =>
                                        updateCalendar((value) => {
                                          if (value.months.length <= 1) return value;
                                          const nextMonths = value.months.filter((_, position) => position !== index);
                                          return {
                                            ...value,
                                            months: nextMonths,
                                            anchor: {
                                              ...value.anchor,
                                              month: Math.min(value.anchor.month, nextMonths.length - 1),
                                            },
                                          };
                                        })
                                      }
                                    >
                                      <SvgIcon name="close" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                              <button
                                type="button"
                                className="wf-lnk wf-inline-icon"
                                onClick={() =>
                                  updateCalendar((value) => ({
                                    ...value,
                                    months: [...value.months, { name: `第${value.months.length + 1}月`, days: 30 }],
                                  }))
                                }
                              >
                                <SvgIcon name="plus" />
                                添加一个月
                              </button>
                              <p className="wf-sum">
                                一年 {yearLength(calendar, 1)} 天
                                {calendar.leap.on ? `，闰年 ${yearLength(calendar, calendar.leap.every)} 天` : ''}
                              </p>
                            </div>
                          ) : null}

                          {topic.key === 'week' ? (
                            <div className="wf-fld">
                              <div className="wf-lb">每周天数</div>
                              <div className="wf-stepper">
                                <button
                                  type="button"
                                  aria-label="减少一天"
                                  onClick={() =>
                                    updateCalendar((value) => ({
                                      ...value,
                                      week: value.week.length > 1 ? value.week.slice(0, -1) : value.week,
                                    }))
                                  }
                                >
                                  <SvgIcon name="minus" />
                                </button>
                                <output>{calendar.week.length}</output>
                                <button
                                  type="button"
                                  aria-label="增加一天"
                                  onClick={() =>
                                    updateCalendar((value) => ({ ...value, week: [...value.week, `第${value.week.length + 1}日`] }))
                                  }
                                >
                                  <SvgIcon name="plus" />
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

                          {topic.key === 'special' ? (
                            <>
                              <div className="wf-fld">
                                <div className="wf-items">
                                  {calendar.specialDays.length > 0 ? (
                                    calendar.specialDays.map((day, index) => (
                                      <div className="wf-item" key={`sp${index}`}>
                                        <input
                                          className="wf-input is-flat"
                                          aria-label="特殊日名称"
                                          value={day.name}
                                          placeholder="输入特殊日名称"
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
                                          <SvgIcon name="close" />
                                        </button>
                                      </div>
                                    ))
                                  ) : (
                                    <p className="wf-items-empty">还没有节日。不添加也可以。</p>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  className="wf-lnk wf-inline-icon"
                                  onClick={() =>
                                    updateCalendar((value) => ({
                                      ...value,
                                      specialDays: [...value.specialDays, { name: '', month: 0, day: 1 }],
                                    }))
                                  }
                                >
                                  <SvgIcon name="plus" />
                                  添加一个特殊日
                                </button>
                              </div>
                              <div className="wf-fld">
                                <button
                                  type="button"
                                  className="wf-sw"
                                  role="switch"
                                  aria-checked={calendar.leap.on}
                                  onClick={() => updateCalendar((value) => ({ ...value, leap: { ...value.leap, on: !value.leap.on } }))}
                                >
                                  <i aria-hidden="true" />
                                  每隔固定年数在年末追加一段闰期
                                </button>
                                {calendar.leap.on ? (
                                  <div className="wf-two">
                                    <div>
                                      <div className="wf-lb">间隔年数</div>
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
                                      <div className="wf-lb">闰期天数</div>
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
                                        placeholder="留空默认显示「闰期」"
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

                          {topic.key === 'speed' ? (
                            <>
                              <div className="wf-fld">
                                <div className="wf-big-num">
                                  ×
                                  <input
                                    className="wf-speed-input"
                                    type="number"
                                    min={0.1}
                                    max={100}
                                    step={0.1}
                                    aria-label="世界时间流速"
                                    value={calendar.speed}
                                    onChange={(event) =>
                                      updateCalendar((value) => ({
                                        ...value,
                                        speed: Math.min(100, Math.max(0.1, Number(event.target.value) || 0.1)),
                                      }))
                                    }
                                  />
                                  <small>现实 1 小时 = 世界 {calendar.speed} 小时</small>
                                </div>
                                <input
                                  type="range"
                                  min={0}
                                  max={SPEEDS.length - 1}
                                  step={1}
                                  aria-label="时间流速滑块"
                                  value={closestSpeedIndex}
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
                                  离开世界时暂停时间推进
                                </button>
                              </div>
                              <div className="wf-fld">
                                <div className="wf-lb">现实今天对应的世界日期</div>
                                <div className="wf-addrow">
                                  <span className="wf-anchor-era">{formatEraYear(calendar.era, calendar.year)}</span>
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
                            </>
                          ) : null}
                        </div>
                      ) : null}
                    </section>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="wf-tprev">
          <div className="wf-cal">
            <div className="wf-cal-head">
              <b>{monthGrid.title}</b>
              <span className="wf-micro">
                <span>{formatEraYear(calendar.era, clock.year)}</span>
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
              <b>一年有几天</b>
              <span>{calendar.mode === 'sync' ? '跟现实一样' : `${yearLength(calendar, clock.year)} 天`}</span>
            </li>
            <li>
              <b>今天星期</b>
              <span>{weekdayName(calendar, clock.weekday)}</span>
            </li>
            <li>
              <b>节日</b>
              <span>{calendar.specialDays[0]?.name.trim() || '未设置'}</span>
            </li>
          </ul>
        </div>
      </div>
    </>
  );
}

export function SelfSection({ draft, patch }: { draft: Draft; patch: Patch }) {
  const identity = draft.identity;
  const names =
    draft.mode === 'world-to-characters'
      ? draft.selected
          .map((id) => draft.candidates.find((item) => item.id === id)?.name)
          .filter((name): name is string => Boolean(name))
      : draft.seeds.map((seed) => seed.name.trim()).filter((name) => name.length > 0);

  function setMode(mode: IdentityMode) {
    patch((current) => ({ ...current, identity: { ...current.identity, mode } }));
  }

  return (
    <>
      <p className="wf-lead wf-rise" style={rise(0)}>
        每个世界拥有独立的用户身份。你可以现在填写，也可以保持默认，进入世界后再设定。
      </p>

      <div className="wf-who wf-rise" style={rise(1)} role="radiogroup" aria-label="你的世界身份">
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
              placeholder="希望世界中的角色如何称呼你"
              onChange={(event) =>
                patch((current) => ({ ...current, identity: { ...current.identity, name: event.target.value } }))
              }
            />
          </div>
          <div className="wf-fld">
            <label htmlFor="wf-self-note">{identity.mode === 'custom' ? '身份简介' : '补充说明'}</label>
            <input
              id="wf-self-note"
              className="wf-input"
              value={identity.note}
              placeholder="简短描述你在这个世界中的处境或身份（选填）"
              onChange={(event) =>
                patch((current) => ({ ...current, identity: { ...current.identity, note: event.target.value } }))
              }
            />
          </div>
        </div>
      ) : null}

      {names.length > 0 ? (
        <div className="wf-fld wf-rise" style={rise(3)}>
          <div className="wf-lb">初始认识的角色</div>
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
        <b>{identity.mode === 'later' ? '稍后设定' : '已记录身份草案'}</b>
        <p>
          {identity.mode === 'later'
            ? '当前不强制填写身份，进入世界后可在该世界的身份模块中随时补充。'
            : '该身份仅在当前世界内生效，进入世界后仍可随时调整。'}
        </p>
      </div>
    </>
  );
}
