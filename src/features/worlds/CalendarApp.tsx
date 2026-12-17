import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import type { CalendarEventRecord, CalendarRecur, CharacterRecord, WorldRecord } from '../../data/db';
import {
  applyEventDelete,
  applyEventEdit,
  expandEvents,
  listCalendarEvents,
  putCalendarEvent,
  type CalendarOccurrence,
  type CalendarScope,
} from '../../data/calendarRepository';
import { harvestLightcone } from '../../data/lightconeRepository';
import { SvgIcon } from '../../components/SvgIcon';
import {
  clockFromTick,
  currentWorldTick,
  dayStartTick,
  engineClock,
  engineHours,
  formatEngine,
  sealTimeEngine,
  secondsPerDay,
  tickFromParts,
} from './timeEngine';
import { monthName, monthsOf, pad2, weekdayName, weekLength } from './worldCalendar';
import './calendar-app.css';

type View = 'month' | 'day';
type Draft = {
  title: string;
  notes: string;
  allDay: boolean;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  endHour: number;
  endMinute: number;
  authorKind: 'user' | 'character';
  characterId: string;
  related: string[];
  recur: CalendarRecur;
  untilOn: boolean;
  untilYear: number;
  untilMonth: number;
  untilDay: number;
};

function emptyDraft(clock: { year: number; month: number; day: number; hour: number; minute: number }): Draft {
  const endHour = clock.hour;
  return {
    title: '',
    notes: '',
    allDay: true,
    year: clock.year,
    month: clock.month,
    day: clock.day,
    hour: clock.hour,
    minute: 0,
    endHour: Math.min(endHour + 1, 72),
    endMinute: 0,
    authorKind: 'user',
    characterId: '',
    related: [],
    recur: 'none',
    untilOn: false,
    untilYear: clock.year,
    untilMonth: clock.month,
    untilDay: clock.day,
  };
}

export function CalendarApp({
  world,
  characters,
  onClose,
}: {
  world: WorldRecord;
  characters: CharacterRecord[];
  onClose: () => void;
}) {
  const engine = useMemo(() => sealTimeEngine(world.timeEngine), [world.timeEngine]);
  const hours = engineHours(engine);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [view, setView] = useState<View>('month');
  const [cursor, setCursor] = useState(() => {
    const now = engineClock(engine, Date.now());
    return { year: now.year, month: now.month, day: now.day };
  });
  const [rows, setRows] = useState<CalendarEventRecord[]>([]);
  const [form, setForm] = useState<Draft | null>(null);
  const [editing, setEditing] = useState<CalendarOccurrence | null>(null);
  const [scopeAsk, setScopeAsk] = useState<null | { kind: 'save' | 'delete'; occ: CalendarOccurrence; draft?: Draft }>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    void harvestLightcone(world.id, engine).then(() => listCalendarEvents(world.id)).then(setRows);
  }, [world.id, engine]);

  const nowClock = engineClock(engine, nowMs);
  const nowTick = engine.mode === 'sync' ? tickFromParts(engine, hours, nowClock.year, nowClock.month, nowClock.day, nowClock.hour, nowClock.minute, nowClock.second) : currentWorldTick(engine, nowMs);
  const months = monthsOf(engine, cursor.year);
  const monthDays = months[cursor.month]?.days ?? 1;
  const week = weekLength(engine);
  const monthStart = dayStartTick(engine, hours, cursor.year, cursor.month, 1);
  const nextMonth = cursor.month + 1 >= months.length ? { year: cursor.year + 1, month: 0 } : { year: cursor.year, month: cursor.month + 1 };
  const monthEnd = dayStartTick(engine, hours, nextMonth.year, nextMonth.month, 1);
  const firstWeekday = clockFromTick(engine, hours, monthStart).weekday;
  const dayStart = dayStartTick(engine, hours, cursor.year, cursor.month, cursor.day);
  const dayEnd = dayStart + secondsPerDay(hours);

  const monthOcc = useMemo(
    () => expandEvents(engine, rows, monthStart, monthEnd, nowTick),
    [engine, rows, monthStart, monthEnd, nowTick],
  );
  const dayOcc = useMemo(
    () => expandEvents(engine, rows, dayStart, dayEnd, nowTick),
    [engine, rows, dayStart, dayEnd, nowTick],
  );

  const formattedNow = formatEngine(engine, nowClock);

  function shiftMonth(delta: number) {
    let year = cursor.year;
    let month = cursor.month + delta;
    let list = monthsOf(engine, year);
    while (month < 0) {
      year -= 1;
      list = monthsOf(engine, year);
      month += list.length;
    }
    while (month >= list.length) {
      month -= list.length;
      year += 1;
      list = monthsOf(engine, year);
    }
    const days = list[month]?.days ?? 1;
    setCursor({ year, month, day: Math.min(cursor.day, days) });
  }

  function occOnDay(day: number) {
    const start = dayStartTick(engine, hours, cursor.year, cursor.month, day);
    const end = start + secondsPerDay(hours);
    return monthOcc.filter((item) => item.occurrenceStart < end && item.occurrenceEnd > start);
  }

  function toDraft(occ?: CalendarOccurrence, day = cursor.day): Draft {
    if (!occ) {
      const base = emptyDraft({ year: cursor.year, month: cursor.month, day, hour: nowClock.hour, minute: 0 });
      base.endHour = Math.min(hours - 1, nowClock.hour + 1);
      return base;
    }
    const start = clockFromTick(engine, hours, occ.occurrenceStart);
    const end = clockFromTick(engine, hours, Math.max(occ.occurrenceStart, occ.occurrenceEnd - 1));
    let untilYear = start.year;
    let untilMonth = start.month;
    let untilDay = start.day;
    if (occ.untilTick != null) {
      const until = clockFromTick(engine, hours, occ.untilTick);
      untilYear = until.year;
      untilMonth = until.month;
      untilDay = until.day;
    }
    return {
      title: occ.title,
      notes: occ.notes,
      allDay: occ.allDay,
      year: start.year,
      month: start.month,
      day: start.day,
      hour: start.hour,
      minute: start.minute,
      endHour: end.hour,
      endMinute: end.minute,
      authorKind: occ.authorKind,
      characterId: occ.characterId ?? '',
      related: [...occ.relatedCharacterIds],
      recur: occ.recur,
      untilOn: occ.untilTick != null,
      untilYear,
      untilMonth,
      untilDay,
    };
  }

  function ticksFromDraft(draft: Draft) {
    const start = draft.allDay
      ? dayStartTick(engine, hours, draft.year, draft.month, draft.day)
      : tickFromParts(engine, hours, draft.year, draft.month, draft.day, draft.hour, draft.minute, 0);
    const end = draft.allDay
      ? start + secondsPerDay(hours)
      : tickFromParts(engine, hours, draft.year, draft.month, draft.day, draft.endHour, draft.endMinute, 0);
    const untilTick = draft.untilOn && draft.recur !== 'none'
      ? dayStartTick(engine, hours, draft.untilYear, draft.untilMonth, draft.untilDay) + secondsPerDay(hours) - 1
      : null;
    return { startTick: start, endTick: Math.max(start + 60, end), untilTick };
  }

  function payload(draft: Draft) {
    const ticks = ticksFromDraft(draft);
    return {
      worldId: world.id,
      authorKind: draft.authorKind,
      characterId: draft.authorKind === 'character' ? draft.characterId || characters[0]?.id : undefined,
      relatedCharacterIds: draft.related,
      title: draft.title,
      notes: draft.notes,
      allDay: draft.allDay,
      startTick: ticks.startTick,
      endTick: ticks.endTick,
      recur: draft.recur,
      untilTick: ticks.untilTick,
    };
  }

  async function save(draft: Draft, occ: CalendarOccurrence | null, scope: CalendarScope = 'this') {
    if (occ) await applyEventEdit(engine, occ, payload(draft), scope);
    else await putCalendarEvent(payload(draft));
    await harvestLightcone(world.id, engine);
    setRows(await listCalendarEvents(world.id));
    setForm(null);
    setEditing(null);
    setScopeAsk(null);
  }

  async function remove(occ: CalendarOccurrence, scope: CalendarScope) {
    await applyEventDelete(engine, occ, scope);
    setRows(await listCalendarEvents(world.id));
    setForm(null);
    setEditing(null);
    setScopeAsk(null);
  }

  function requestSave(draft: Draft) {
    if (editing && editing.recur !== 'none') {
      setScopeAsk({ kind: 'save', occ: editing, draft });
      return;
    }
    void save(draft, editing);
  }

  function requestDelete() {
    if (!editing) return;
    if (editing.recur !== 'none') {
      setScopeAsk({ kind: 'delete', occ: editing });
      return;
    }
    void remove(editing, 'this');
  }

  function authorLabel(item: CalendarOccurrence) {
    if (item.authorKind === 'user') return '你写的';
    return characters.find((c) => c.id === item.characterId)?.name || '角色';
  }

  const cells = firstWeekday + monthDays;
  const grid = Math.ceil(cells / week) * week;

  return (
    <section className="cal-app" aria-label="日历">
      <div className="cal-wrap">
        <div className="cal-micro">
          <button type="button" onClick={onClose} aria-label="关闭">
            <SvgIcon name="close" />
            关闭
          </button>
          <span className="r">日历</span>
          <span>{world.name.trim() || '未名'}</span>
          <span>{formattedNow.year} {formattedNow.date}</span>
        </div>
        <header className="cal-hd">
          <div>
            <h1>
              {monthName(months[cursor.month]?.name ?? '')}
              <span style={{ fontSize: '.42em', display: 'block', fontWeight: 500 }}>{cursor.year}</span>
            </h1>
            <p>今天是世界此刻。格子跟着这个世界的月长和星期。过了的事仍留在本子上。</p>
          </div>
          <div className="cal-hd-nav">
            <button type="button" onClick={() => shiftMonth(-1)} aria-label="上一月">
              上月
            </button>
            <button
              type="button"
              onClick={() => {
                setCursor({ year: nowClock.year, month: nowClock.month, day: nowClock.day });
                setView('month');
              }}
            >
              此刻
            </button>
            <button type="button" onClick={() => shiftMonth(1)} aria-label="下一月">
              下月
            </button>
            <button type="button" onClick={() => { setEditing(null); setForm(toDraft(undefined, view === 'day' ? cursor.day : nowClock.month === cursor.month ? nowClock.day : 1)); }}>
              新事件
            </button>
          </div>
        </header>

        {view === 'month' ? (
          <div className="cal-week" style={{ '--wk': week } as CSSProperties}>
            <div className="cal-week-hd">
              {Array.from({ length: week }, (_, i) => (
                <span key={i}>{weekdayName(engine, i)}</span>
              ))}
            </div>
            <div className="cal-days">
              {Array.from({ length: grid }, (_, i) => {
                const day = i - firstWeekday + 1;
                const inMonth = day >= 1 && day <= monthDays;
                const today = inMonth && day === nowClock.day && cursor.month === nowClock.month && cursor.year === nowClock.year;
                const items = inMonth ? occOnDay(day) : [];
                return (
                  <button
                    key={i}
                    type="button"
                    className={`${inMonth ? '' : 'is-out'}${today ? ' is-today' : ''}`}
                    disabled={!inMonth}
                    onClick={() => {
                      if (!inMonth) return;
                      setCursor((c) => ({ ...c, day }));
                      setView('day');
                    }}
                  >
                    <b>{inMonth ? day : ''}</b>
                    {items.slice(0, 3).map((item) => (
                      <i key={`${item.id}-${item.occurrenceStart}`} className={item.occurred ? 'is-done' : ''}>
                        {item.title}
                      </i>
                    ))}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="cal-day">
            <div className="cal-hd-nav">
              <button type="button" onClick={() => setView('month')}>
                回月
              </button>
              <span>
                {cursor.year} · {monthName(months[cursor.month]?.name ?? '')} {cursor.day}
              </span>
            </div>
            <div className="cal-allday">
              {dayOcc.filter((item) => item.allDay).map((item) => (
                <button key={`${item.id}-${item.occurrenceStart}`} type="button" onClick={() => { setEditing(item); setForm(toDraft(item)); }}>
                  {item.title}
                  <span className="cal-author">{authorLabel(item)}{item.occurred ? ' · 已过' : ''}</span>
                </button>
              ))}
              {dayOcc.filter((item) => item.allDay).length === 0 ? <p className="cal-empty">这一天还没有全天事件。</p> : null}
            </div>
            {Array.from({ length: hours }, (_, hour) => {
              const slotStart = dayStart + hour * 3600;
              const slotEnd = slotStart + 3600;
              const items = dayOcc.filter((item) => !item.allDay && item.occurrenceStart < slotEnd && item.occurrenceEnd > slotStart);
              return (
                <div className="cal-slot" key={hour}>
                  <small>{pad2(hour)}</small>
                  <div>
                    {items.map((item) => (
                      <button key={`${item.id}-${item.occurrenceStart}`} type="button" onClick={() => { setEditing(item); setForm(toDraft(item)); }}>
                        {item.title}
                        <span className="cal-author">{authorLabel(item)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {form ? (
        <form
          className="cal-form"
          onSubmit={(event) => {
            event.preventDefault();
            requestSave(form);
          }}
        >
          <h2>{editing ? '改事件' : '新事件'}</h2>
          <label>
            标题
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </label>
          <label>
            <input type="checkbox" checked={form.allDay} onChange={(e) => setForm({ ...form, allDay: e.target.checked })} />
            全天
          </label>
          <div className="row">
            <label>
              年
              <input type="number" min={1} value={form.year} onChange={(e) => setForm({ ...form, year: Number(e.target.value) })} />
            </label>
            <label>
              月
              <select value={form.month} onChange={(e) => setForm({ ...form, month: Number(e.target.value) })}>
                {monthsOf(engine, form.year).map((month, index) => (
                  <option key={month.name + index} value={index}>
                    {monthName(month.name)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              日
              <input type="number" min={1} max={monthsOf(engine, form.year)[form.month]?.days ?? 1} value={form.day} onChange={(e) => setForm({ ...form, day: Number(e.target.value) })} />
            </label>
          </div>
          {form.allDay ? null : (
            <div className="row">
              <label>
                开始时
                <input type="number" min={0} max={hours - 1} value={form.hour} onChange={(e) => setForm({ ...form, hour: Number(e.target.value) })} />
              </label>
              <label>
                分
                <input type="number" min={0} max={59} value={form.minute} onChange={(e) => setForm({ ...form, minute: Number(e.target.value) })} />
              </label>
              <label>
                结束时
                <input type="number" min={0} max={hours - 1} value={form.endHour} onChange={(e) => setForm({ ...form, endHour: Number(e.target.value) })} />
              </label>
              <label>
                分
                <input type="number" min={0} max={59} value={form.endMinute} onChange={(e) => setForm({ ...form, endMinute: Number(e.target.value) })} />
              </label>
            </div>
          )}
          <label>
            备注
            <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </label>
          <label>
            作者
            <select
              value={form.authorKind === 'user' ? 'user' : form.characterId}
              onChange={(e) => {
                const value = e.target.value;
                if (value === 'user') setForm({ ...form, authorKind: 'user', characterId: '' });
                else setForm({ ...form, authorKind: 'character', characterId: value });
              }}
            >
              <option value="user">你</option>
              {characters.map((character) => (
                <option key={character.id} value={character.id}>
                  {character.name}
                </option>
              ))}
            </select>
          </label>
          {characters.length ? (
            <label>
              与这些角色有关
              <select
                multiple
                value={form.related}
                onChange={(e) => setForm({ ...form, related: [...e.target.selectedOptions].map((o) => o.value) })}
              >
                {characters.map((character) => (
                  <option key={character.id} value={character.id}>
                    {character.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label>
            重复
            <select value={form.recur} onChange={(e) => setForm({ ...form, recur: e.target.value as CalendarRecur })}>
              <option value="none">不重复</option>
              <option value="day">每世界日</option>
              <option value="week">每世界周</option>
              <option value="month">每世界月</option>
              <option value="year">每世界年</option>
            </select>
          </label>
          {form.recur !== 'none' ? (
            <>
              <label>
                <input type="checkbox" checked={form.untilOn} onChange={(e) => setForm({ ...form, untilOn: e.target.checked })} />
                有结束日
              </label>
              {form.untilOn ? (
                <div className="row">
                  <label>
                    止于年
                    <input type="number" min={1} value={form.untilYear} onChange={(e) => setForm({ ...form, untilYear: Number(e.target.value) })} />
                  </label>
                  <label>
                    月
                    <select value={form.untilMonth} onChange={(e) => setForm({ ...form, untilMonth: Number(e.target.value) })}>
                      {monthsOf(engine, form.untilYear).map((month, index) => (
                        <option key={month.name + index} value={index}>
                          {monthName(month.name)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    日
                    <input type="number" min={1} value={form.untilDay} onChange={(e) => setForm({ ...form, untilDay: Number(e.target.value) })} />
                  </label>
                </div>
              ) : null}
            </>
          ) : null}
          <div className="actions">
            <button type="submit" className="primary">
              写入
            </button>
            <button type="button" onClick={() => { setForm(null); setEditing(null); }}>
              取消
            </button>
            {editing ? (
              <button type="button" className="danger" onClick={requestDelete}>
                删除
              </button>
            ) : null}
          </div>
        </form>
      ) : null}

      {scopeAsk ? (
        <div className="cal-form" role="alertdialog">
          <h2>{scopeAsk.kind === 'save' ? '改这条重复事件' : '删这条重复事件'}</h2>
          <p>仅这次，或这次及以后。</p>
          <div className="actions">
            <button
              type="button"
              className="primary"
              onClick={() => {
                if (scopeAsk.kind === 'save' && scopeAsk.draft) void save(scopeAsk.draft, scopeAsk.occ, 'this');
                else void remove(scopeAsk.occ, 'this');
              }}
            >
              仅这次
            </button>
            <button
              type="button"
              onClick={() => {
                if (scopeAsk.kind === 'save' && scopeAsk.draft) void save(scopeAsk.draft, scopeAsk.occ, 'future');
                else void remove(scopeAsk.occ, 'future');
              }}
            >
              这次及以后
            </button>
            <button type="button" onClick={() => setScopeAsk(null)}>
              返回
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
