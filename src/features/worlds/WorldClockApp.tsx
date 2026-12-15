import { useEffect, useId, useMemo, useState } from 'react';
import type { WorldRecord } from '../../data/db';
import { putWorld } from '../../data/worldRepository';
import { SvgIcon } from '../../components/SvgIcon';
import { SPEEDS } from './worldCreationContent';
import type { CalendarDraft, CalendarFace } from './worldCalendar';
import { calendarFaceOf, monthName, pad2, yearLength } from './worldCalendar';
import {
  clampHoursPerDay,
  definitionWouldRemap,
  engineClock,
  formatEngine,
  MAX_HOURS_PER_DAY,
  MIN_HOURS_PER_DAY,
  monthOptions,
  paintEngineFace,
  pausesOnHall,
  sealTimeEngine,
  setEngineMode,
  setWorldNow,
  type TimeEngine,
} from './timeEngine';
import './world-clock.css';

const MODES: { value: CalendarDraft['mode']; title: string; note: string }[] = [
  { value: 'sync', title: '跟现实一样', note: '只读设备钟。要拨世界此刻，先改成另外两种。' },
  { value: 'custom', title: '自建日历', note: '按这套历法与流速走。回大厅是否暂停可另选。' },
  { value: 'free', title: '只在进入时走', note: '回到意识之海就冻住，再进来接着走。' },
];

const FACES: { value: CalendarFace; title: string; note: string }[] = [
  { value: 'gregorian', title: '公历', note: '月名按地球写。不改变运行态。' },
  { value: 'guofeng', title: '古风', note: '年号、正月、时辰。一天仍按小时数走。' },
  { value: 'xihuan', title: '西幻', note: '纪元与七曜的写法。' },
  { value: 'custom', title: '自拟', note: '月名、星期都自己定。' },
];

function ModeGlyph({ mode }: { mode: CalendarDraft['mode'] }) {
  if (mode === 'sync') {
    return (
      <svg viewBox="0 0 160 58" aria-hidden="true">
        <g stroke="currentColor" fill="none">
          <path d="M4 18h152M4 46h152" />
          <path d="M4 12v12M24 14v8M44 12v12M64 14v8M84 12v12M104 14v8M124 12v12M144 14v8M4 40v12M24 42v8M44 40v12M64 42v8M84 40v12M104 42v8M124 40v12M144 42v8" />
        </g>
        <path d="M94 4v50" stroke="var(--red)" strokeWidth="1.5" fill="none" />
        <g fill="currentColor" fontSize="7" fontFamily="Space Mono,monospace">
          <text x="4" y="8">
            设备
          </text>
          <text x="4" y="36">
            世界
          </text>
        </g>
      </svg>
    );
  }
  if (mode === 'custom') {
    return (
      <svg viewBox="0 0 160 58" aria-hidden="true">
        <g stroke="currentColor" fill="none">
          <path d="M4 18h152M4 46h152" />
          <path d="M4 12v12M44 12v12M84 12v12M124 12v12M4 40v12M14 42v8M24 40v12M34 42v8M44 40v12M54 42v8M64 40v12M74 42v8M84 40v12M94 42v8M104 40v12M114 42v8M124 40v12M134 42v8M144 40v12" />
        </g>
        <rect x="4" y="15" width="40" height="6" fill="var(--red)" />
        <rect x="4" y="43" width="120" height="6" fill="var(--red)" />
        <g fill="currentColor" fontSize="7" fontFamily="Space Mono,monospace">
          <text x="60" y="10">
            现实 1 小时
          </text>
          <text x="60" y="38">
            世界 N 小时
          </text>
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 160 58" aria-hidden="true">
      <path d="M4 30h72" stroke="currentColor" strokeWidth="2" fill="none" />
      <path d="M76 30h80" stroke="currentColor" strokeDasharray="2 4" fill="none" />
      <rect x="72" y="20" width="8" height="20" fill="var(--red)" />
      <path d="M4 50h72" stroke="currentColor" strokeWidth="5" fill="none" />
      <path d="M76 50h80" stroke="currentColor" strokeWidth="5" strokeDasharray="1 3" opacity=".6" fill="none" />
      <g fill="currentColor" fontSize="7" fontFamily="Space Mono,monospace">
        <text x="4" y="16">
          在场 · 走
        </text>
        <text x="92" y="16">
          离开 · 冻住
        </text>
      </g>
    </svg>
  );
}

function dateBlocks(text: string) {
  let seed = text.length * 131 + (text.charCodeAt(0) || 1);
  const rand = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = x + Math.imul(x ^ (x >>> 7), 61 | x) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  return Array.from(text).map((ch, index) => {
    if (ch === ' ') return { ch: ' ', fill: false, size: 1, dy: 0, key: `s${index}` };
    return {
      ch,
      fill: rand() < 0.7,
      size: 0.85 + rand() * 0.3,
      dy: (rand() - 0.5) * 0.3,
      key: `s${index}`,
    };
  });
}

function EngineDial({
  hour,
  minute,
  second,
  hoursPerDay,
}: {
  hour: number;
  minute: number;
  second: number;
  hoursPerDay: number;
}) {
  const uid = useId().replace(/:/g, '');
  const hours = clampHoursPerDay(hoursPerDay);
  const tot = hour * 3600 + minute * 60 + second;
  const hourAngle = (tot / (hours * 3600)) * 360;
  const minuteAngle = ((tot % 3600) / 3600) * 360;
  const secondAngle = second * 6;
  const n = Math.min(hours, 72);
  const ticks = Array.from({ length: n }, (_, i) => i);
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <path id={`${uid}cp`} d="M100 100m-106 0a106 106 0 1 1 212 0a106 106 0 1 1-212 0" fill="none" />
      <g className="wclk-rt">
        <text fontSize="6" fill="currentColor" fontFamily="Space Mono,monospace" letterSpacing="2" opacity=".75">
          <textPath href={`#${uid}cp`}>世界此刻 · TIME ENGINE · 时间引擎 · 世界此刻 · TIME ENGINE · 时间引擎 · </textPath>
        </text>
      </g>
      <circle cx="100" cy="100" r="96" fill="none" stroke="currentColor" strokeWidth=".8" />
      <circle cx="100" cy="100" r="62" fill="none" stroke="currentColor" strokeWidth=".6" strokeDasharray="1 3" />
      <circle cx="100" cy="100" r="38" fill="none" stroke="currentColor" strokeWidth=".6" />
      {ticks.map((i) => {
        const a = (i / n) * Math.PI * 2;
        const big = i % Math.max(1, Math.round(n / 12)) === 0;
        const r1 = big ? 72 : 78;
        return (
          <line
            key={i}
            x1={100 + Math.sin(a) * r1}
            y1={100 - Math.cos(a) * r1}
            x2={100 + Math.sin(a) * 86}
            y2={100 - Math.cos(a) * 86}
            stroke="currentColor"
            strokeWidth={big ? 1.6 : 0.8}
          />
        );
      })}
      <g transform={`rotate(${hourAngle} 100 100)`}>
        <line x1="100" y1="100" x2="100" y2="54" stroke="currentColor" strokeWidth="4" />
      </g>
      <g transform={`rotate(${minuteAngle} 100 100)`}>
        <line x1="100" y1="100" x2="100" y2="30" stroke="currentColor" strokeWidth="1.6" />
      </g>
      <g transform={`rotate(${secondAngle} 100 100)`}>
        <line x1="100" y1="112" x2="100" y2="22" stroke="var(--red)" strokeWidth="1" />
        <rect x="96" y="16" width="8" height="8" fill="var(--red)" />
      </g>
      <rect x="96" y="96" width="8" height="8" fill="currentColor" />
      <text x="100" y="12" textAnchor="middle" fontSize="7" fill="currentColor" fontFamily="Space Mono,monospace">
        0 / {hours}
      </text>
    </svg>
  );
}

function EngineSky({
  hour,
  minute,
  second,
  hoursPerDay,
  shichen,
}: {
  hour: number;
  minute: number;
  second: number;
  hoursPerDay: number;
  shichen: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const hours = clampHoursPerDay(hoursPerDay);
  const tot = hour * 3600 + minute * 60 + second;
  const f = tot / (hours * 3600);
  const sunX = f * 600;
  const sunY = 38 - 26 * Math.cos((f - 0.5) * Math.PI * 2);
  let path = '';
  for (let x = 0; x <= 600; x += 10) {
    path += `${x ? 'L' : 'M'}${x} ${(38 - 26 * Math.cos((x / 600 - 0.5) * Math.PI * 2)).toFixed(1)}`;
  }
  const n = Math.min(hours, 72);
  const SH = '子丑寅卯辰巳午未申酉戌亥';
  return (
    <svg viewBox="0 0 600 84" aria-hidden="true">
      <defs>
        <pattern id={`${uid}np`} width="5" height="5" patternUnits="userSpaceOnUse">
          <circle cx="2.5" cy="2.5" r="1.1" fill="currentColor" />
        </pattern>
      </defs>
      <rect x="0" y="38" width="150" height="34" fill={`url(#${uid}np)`} opacity=".5" />
      <rect x="450" y="38" width="150" height="34" fill={`url(#${uid}np)`} opacity=".5" />
      <path d="M0 38h600" stroke="currentColor" strokeDasharray="2 3" fill="none" />
      <path d={path} fill="none" stroke="currentColor" strokeWidth="1.4" />
      {Array.from({ length: n + 1 }, (_, i) => (
        <path key={i} d={`M${(i / n) * 600} 80v4`} stroke="currentColor" fill="none" />
      ))}
      {shichen
        ? Array.from(SH).map((ch, i) => (
            <text key={ch} x={Math.max(6, i * 50)} y="76" textAnchor={i ? 'middle' : 'start'} fill="currentColor" fontSize="8" fontFamily="Noto Serif SC,serif">
              {ch}
            </text>
          ))
        : null}
      <text x="0" y="8" fontSize="7" fill="currentColor" fontFamily="Space Mono,monospace" opacity=".7">
        日轨 · {hours} 小时一天 · 斜点是夜
      </text>
      <g transform={`translate(${sunX.toFixed(1)} ${sunY.toFixed(1)})`}>
        <circle r="10" fill="none" stroke="currentColor" strokeDasharray="2 2" />
        <rect x="-4" y="-4" width="8" height="8" fill="var(--red)" />
      </g>
    </svg>
  );
}

function sameEngine(a: TimeEngine, b: TimeEngine) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function SectionHead({ no, title, tag, id }: { no: string; title: string; tag?: string; id: string }) {
  return (
    <div className="wclk-sh">
      <span className="no">{no}</span>
      <h2 id={id}>{title}</h2>
      {tag ? <span className="tg">{tag}</span> : null}
    </div>
  );
}

export function WorldClockApp({
  world,
  onWorld,
  onClose,
}: {
  world: WorldRecord;
  onWorld: (world: WorldRecord) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(() => sealTimeEngine(world.timeEngine));
  const [saved, setSaved] = useState(() => sealTimeEngine(world.timeEngine));
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [setYear, setSetYear] = useState(1);
  const [setMonth, setSetMonth] = useState(0);
  const [setDay, setSetDay] = useState(1);
  const [setHour, setSetHour] = useState(0);
  const [setMinute, setSetMinute] = useState(0);
  const [confirmRemap, setConfirmRemap] = useState(false);
  const [confirmSync, setConfirmSync] = useState(false);
  const [frame, setFrame] = useState('00');

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const id = window.setInterval(() => setNowMs(Date.now()), reduced ? 1000 : 250);
    const frames = window.setInterval(() => setFrame(pad2(Math.floor((performance.now() % 1000) / 40))), reduced ? 1000 : 40);
    return () => {
      window.clearInterval(id);
      window.clearInterval(frames);
    };
  }, []);

  const clock = useMemo(() => engineClock(draft, nowMs), [draft, nowMs]);
  const formatted = useMemo(() => formatEngine(draft, clock), [draft, clock]);
  const dirty = !sameEngine(draft, saved);
  const months = monthOptions(draft, clock.year);
  const sync = draft.mode === 'sync';
  const frozen = !draft.inWorld && pausesOnHall(draft) && draft.frozenTick != null;
  const hours = sync ? 24 : clampHoursPerDay(draft.hoursPerDay);
  const face = calendarFaceOf(draft);
  const shichen = face === 'guofeng' && hours === 24 && !sync;
  const running = sync || (!frozen && (draft.mode === 'free' || draft.mode === 'custom'));
  const blocks = useMemo(() => dateBlocks(formatted.date), [formatted.date]);
  const civil = formatted.civil;
  const yearDays = yearLength(draft, 1);
  const customFace = face === 'custom';

  useEffect(() => {
    const now = engineClock(draft, Date.now());
    setSetYear(now.year);
    setSetMonth(now.month);
    setSetDay(now.day);
    setSetHour(now.hour);
    setSetMinute(now.minute);
  }, [draft.mode, saved.mode, saved.worldTick, saved.realUnixMs]);

  function patch(updater: (value: TimeEngine) => TimeEngine) {
    setDraft((current) => updater(current));
  }

  async function write(next: TimeEngine) {
    const sealed = sealTimeEngine({ ...next, inWorld: true }, Date.now());
    const record = { ...world, timeEngine: sealed };
    await putWorld(record);
    onWorld(record);
    setDraft(sealed);
    setSaved(sealed);
    setConfirmRemap(false);
    setConfirmSync(false);
  }

  function requestSave() {
    if (saved.mode !== 'sync' && draft.mode === 'sync') {
      setConfirmSync(true);
      return;
    }
    if (definitionWouldRemap(saved, draft)) {
      setConfirmRemap(true);
      return;
    }
    void write(draft);
  }

  const status = sync
    ? '此刻等于你设备上的时间。引擎关着。'
    : frozen
      ? '时间冻在回大厅的那一刻。再进入这个世界才会继续走。'
      : draft.mode === 'free'
        ? '你还在这个世界里，时间正在走。回到意识之海会停住。'
        : draft.pause
          ? `现实 1 小时，世界过 ${draft.speed} 小时。回大厅会暂停。`
          : `现实 1 小时，世界过 ${draft.speed} 小时。回大厅也继续走。`;

  const eng =
    draft.mode === 'sync' ? 'SYNC · 引擎关' : draft.mode === 'custom' ? `自建 · ×${draft.speed}` : '在场计时';

  const eraLine = [formatted.year, draft.origin.trim() ? `自「${draft.origin.trim()}」起` : ''].filter(Boolean).join(' · ');

  return (
    <section className="wclk-app" aria-label="世界时钟">
      <div className="wclk-wrap">
        <header className="wclk-hd">
          <div className="wclk-micro">
            <button type="button" className="close" onClick={onClose} aria-label="关闭">
              <SvgIcon name="close" />
              关闭
            </button>
            <span className="r">世界时钟</span>
            <span>{world.name.trim() || '未名'}</span>
            <span>进入后可随时修改</span>
          </div>
          <div className="wclk-gl" aria-hidden="true">
            <b className="g0">时</b>
            <b className="g1 s1">时</b>
            <b className="g1 s2">时</b>
            <b className="g1 s3">时</b>
            <b className="g2">时</b>
          </div>
          <div className="wclk-ph" aria-hidden="true">
            <div className="wclk-ht" />
            <svg viewBox="0 0 100 120">
              <g fill="none" stroke="currentColor">
                <circle cx="58" cy="52" r="14" />
                <circle cx="58" cy="52" r="26" strokeDasharray="1 3" />
                <circle cx="58" cy="52" r="40" />
                <path d="M0 52h100M58 0v120" />
              </g>
              <rect x="55" y="49" width="6" height="6" fill="var(--red)" />
            </svg>
            <div className="wclk-ht x1" />
            <i style={{ left: '-14%', top: '34%', width: '46%', height: '7%' }} />
            <i className="w" style={{ right: '-16%', top: '56%', width: '52%', height: '9%' }} />
            <i style={{ left: '20%', bottom: '14%', width: '60%', height: '3%' }} />
            <small>{world.name.trim() || '未名'}</small>
          </div>
          <h1>
            <span>时间</span>
            <span>引擎</span>
          </h1>
          <p className="en">Time Engine</p>
          <div className="wclk-ann">
            <b className="wclk-bcd" />
            <span className="wclk-est">EST. CLOCK</span>
            <span>↘ 注释 02 · 世界的钟，不一定是现实的钟</span>
          </div>
          <div className="wclk-vt" aria-hidden="true">
            注释 01 · 时间引擎 · 进入后可随时修改
          </div>
        </header>

        <section className="wclk-sec" aria-labelledby="wclk-h0">
          <SectionHead id="wclk-h0" no="00" title="此刻" tag="动态，不是设置文案" />
          <div className="wclk-now">
            <div className="wclk-fx" aria-hidden="true">
              <i className="wclk-fg a" />
              <i className="wclk-fg b" />
              <div className="gr" />
              <b className="scn" />
              <svg className="star" viewBox="0 0 100 100">
                <path d="M50 0C53 38 62 47 100 50 62 53 53 62 50 100 47 62 38 53 0 50 38 47 47 38 50 0Z" />
              </svg>
              <div className="xh" />
            </div>
            <div className="lb">
              <i className={running ? 'on' : ''} />
              <span>REC</span>
              <span>
                {civil}:{frame}
              </span>
              <span>{eng}</span>
            </div>
            <div className="copy">
              <div className="wclk-era">{eraLine}</div>
              <div className="wclk-dt">
                {blocks.map((item) =>
                  item.ch === ' ' ? (
                    ' '
                  ) : (
                    <span
                      key={item.key}
                      className={'sb' + (item.fill ? ' k' : '')}
                      style={{ fontSize: `${item.size.toFixed(2)}em`, transform: `translateY(${item.dy.toFixed(2)}em)` }}
                    >
                      {item.ch}
                    </span>
                  ),
                )}
              </div>
              <div className="wclk-wk">
                <span>{formatted.weekday}</span>
                {shichen ? (
                  <span>
                    <em>■</em> {formatted.time}
                  </span>
                ) : null}
              </div>
              <div className="wclk-tm" data-t={civil} role="timer">
                {civil}
              </div>
              <div className={'wclk-st' + (running ? ' on' : '')}>{status}</div>
            </div>
            <div className="wclk-dial">
              <EngineDial hour={clock.hour} minute={clock.minute} second={clock.second} hoursPerDay={hours} />
            </div>
            <div className="wclk-sky">
              <EngineSky hour={clock.hour} minute={clock.minute} second={clock.second} hoursPerDay={hours} shichen={shichen} />
            </div>
          </div>
          <div className="wclk-wr">
            <span className={'wclk-tag ' + (dirty ? 'no' : 'ok')}>{dirty ? '尚未写入。' : '已写入这个世界的时间引擎。'}</span>
          </div>
        </section>

        <section className="wclk-sec" aria-labelledby="wclk-h1">
          <SectionHead id="wclk-h1" no="01" title="时间怎么走" />
          <div className="wclk-tmode" role="radiogroup" aria-label="时间怎么走">
            {MODES.map((mode) => (
              <button
                key={mode.value}
                type="button"
                aria-pressed={draft.mode === mode.value}
                onClick={() => patch((value) => setEngineMode(value, mode.value, Date.now()))}
              >
                <ModeGlyph mode={mode.value} />
                <b>{mode.title}</b>
                <span>{mode.note}</span>
              </button>
            ))}
          </div>
          {sync ? <p className="wclk-note warn">跟现实一样时不能拨钟、不能改流速、也不能改一天有几小时。先换成自建日历或只在进入时走。</p> : null}
        </section>

        {!sync ? (
          <section className="wclk-sec">
            <SectionHead id="wclk-h2" no="02" title="拨到此刻" tag="仅非 sync" />
            <p className="wclk-note">只改「现在是何时」，用保存当时的现实时间重新对齐。不改月份天数。</p>
            <div className="wclk-flds">
              <div className="wclk-f">
                <label htmlFor="wclk-y">年</label>
                <input id="wclk-y" className="wclk-in" type="number" min={1} value={setYear} onChange={(event) => setSetYear(Math.max(1, Number(event.target.value) || 1))} />
              </div>
              <div className="wclk-f">
                <label htmlFor="wclk-m">月</label>
                <select id="wclk-m" className="wclk-in" value={setMonth} onChange={(event) => setSetMonth(Number(event.target.value))}>
                  {months.map((month, index) => (
                    <option key={`sm${index}`} value={index}>
                      {monthName(month.name)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="wclk-f">
                <label htmlFor="wclk-d">日</label>
                <input id="wclk-d" className="wclk-in" type="number" min={1} max={months[setMonth]?.days ?? 1} value={setDay} onChange={(event) => setSetDay(Math.max(1, Number(event.target.value) || 1))} />
              </div>
              <div className="wclk-f">
                <label htmlFor="wclk-h">时</label>
                <input id="wclk-h" className="wclk-in" type="number" min={0} max={hours - 1} value={setHour} onChange={(event) => setSetHour(Number(event.target.value) || 0)} />
              </div>
              <div className="wclk-f">
                <label htmlFor="wclk-mi">分</label>
                <input id="wclk-mi" className="wclk-in" type="number" min={0} max={59} value={setMinute} onChange={(event) => setSetMinute(Number(event.target.value) || 0)} />
              </div>
            </div>
            <p className="wclk-align">
              <button
                type="button"
                className="wclk-btn line"
                onClick={() => {
                  const next = setWorldNow(draft, { year: setYear, month: setMonth, day: setDay, hour: setHour, minute: setMinute }, Date.now());
                  if (definitionWouldRemap(saved, next)) {
                    setDraft(next);
                    setConfirmRemap(true);
                    return;
                  }
                  void write(next);
                }}
              >
                对齐到这一刻
              </button>
            </p>
          </section>
        ) : null}

        <section className="wclk-sec">
          <SectionHead id="wclk-h3" no="03" title="一天有几小时" />
          <p className="wclk-note">分和秒仍是 60。改小时数会让已经记下的事件换算出不同的钟点，保存前会再问一次。</p>
          <fieldset disabled={sync}>
            <div className="wclk-stp" role="group" aria-label="一天有几小时">
              <button type="button" aria-label="减少一小时" onClick={() => patch((value) => ({ ...value, hoursPerDay: clampHoursPerDay(value.hoursPerDay - 1) }))}>
                <SvgIcon name="minus" />
              </button>
              <output>{hours}</output>
              <button type="button" aria-label="增加一小时" onClick={() => patch((value) => ({ ...value, hoursPerDay: clampHoursPerDay(value.hoursPerDay + 1) }))}>
                <SvgIcon name="plus" />
              </button>
            </div>
            <span className="wclk-hint">
              范围 {MIN_HOURS_PER_DAY}–{MAX_HOURS_PER_DAY}
            </span>
          </fieldset>
          <div className="wclk-vz">
            <span className="cap">
              一天 = {hours} 格 · 斜线是夜 · 红格是此刻
            </span>
            <div className="wclk-cells">
              {Array.from({ length: hours }, (_, i) => {
                const night = i / hours < 0.25 || i / hours >= 0.75;
                return (
                  <i key={i} className={(night ? 'n ' : '') + (i === clock.hour ? 'c' : '')}>
                    {i}
                  </i>
                );
              })}
            </div>
          </div>
        </section>

        {draft.mode === 'custom' ? (
          <section className="wclk-sec">
            <SectionHead id="wclk-h4" no="04" title="流速" tag="仅自建日历" />
            <div className="wclk-big">
              ×{draft.speed}
              <small>现实 1 小时 = 世界 {draft.speed} 小时。</small>
            </div>
            <div className="wclk-vz">
              <span className="cap">同样的一段时间，两边各走多少</span>
              <div className="wclk-spd">
                <b>现实 1 小时</b>
                <div className="wclk-trk">
                  <i className="r" style={{ width: `${100 / 24}%` }} />
                </div>
                <b>世界 {draft.speed} 小时</b>
                <div className="wclk-trk">
                  <i style={{ width: `${Math.min(100, draft.speed * (100 / 24))}%` }} />
                </div>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={SPEEDS.length - 1}
              value={SPEEDS.reduce((best, speed, index) => (Math.abs(speed - draft.speed) < Math.abs(SPEEDS[best] - draft.speed) ? index : best), 0)}
              onChange={(event) => patch((value) => ({ ...value, speed: SPEEDS[Number(event.target.value)] ?? 1 }))}
              aria-label="时间流速"
            />
            <div className="wclk-tk">
              {SPEEDS.map((speed) => (
                <span key={speed}>×{speed}</span>
              ))}
            </div>
            <button type="button" className="wclk-sw" role="switch" aria-checked={draft.pause} onClick={() => patch((value) => ({ ...value, pause: !value.pause }))}>
              <i />
              离开大厅时暂停时间推进
            </button>
          </section>
        ) : null}

        <section className="wclk-sec">
          <SectionHead id="wclk-h5" no="05" title="日子怎么写" />
          <p className="wclk-note">只换称呼和月名。跟现实一样时，钟仍读设备；自建之后这些写法才作用在世界此刻上。</p>
          <div className="wclk-seg" role="radiogroup" aria-label="日子怎么写">
            {FACES.map((item) => (
              <button
                key={item.value}
                type="button"
                aria-pressed={face === item.value}
                disabled={sync && item.value !== 'gregorian'}
                onClick={() => patch((value) => paintEngineFace(value, item.value))}
              >
                {item.title}
              </button>
            ))}
          </div>
          <p className="wclk-note">{FACES.find((item) => item.value === face)?.note}</p>
        </section>

        {!sync ? (
          <section className="wclk-sec">
            <SectionHead id="wclk-h6" no="06" title="历法细节" tag="仅非 sync" />
            <p className="wclk-note warn">改月份天数、闰期或一周几天，会让旧事件的日期显示对不上。保存时会提示。</p>
            <div className="wclk-vz">
              <span className="cap">
                一年 = {draft.months.length} 个月 · 平年 {yearDays} 天{draft.leap.on ? ' · 斜线是闰期' : ''} · 红色是此刻
              </span>
              <div className="wclk-ybar">
                {draft.months.map((month, index) => (
                  <i key={`yb${index}`} style={{ flex: month.days }} className={index === clock.month ? 'c' : ''}>
                    {index + 1}
                  </i>
                ))}
                {draft.leap.on ? (
                  <i style={{ flex: draft.leap.days }} className={'l' + (clock.month >= draft.months.length ? ' c' : '')} />
                ) : null}
              </div>
              <div className="wclk-cells wkc" style={{ marginTop: 14, gridTemplateColumns: `repeat(${draft.week.length}, minmax(0, 1fr))` }}>
                {draft.week.map((name, index) => (
                  <i key={`wk${index}`} className={index === clock.weekday ? 'c' : ''}>
                    {name.slice(0, 3)}
                  </i>
                ))}
              </div>
            </div>
            <div className="wclk-details">
              <details>
                <summary>
                  纪年名称
                  <b>+</b>
                </summary>
                <div className="wclk-dbd">
                  <div className="wclk-three wclk-two">
                    <div className="wclk-f">
                      <label htmlFor="wclk-era">纪年名称</label>
                      <input id="wclk-era" className="wclk-in t" value={draft.era} placeholder="纪年、可留空" onChange={(event) => patch((value) => ({ ...value, era: event.target.value }))} />
                    </div>
                    <div className="wclk-f">
                      <label htmlFor="wclk-ori">纪年从哪件事开始</label>
                      <input id="wclk-ori" className="wclk-in t" value={draft.origin} placeholder="选填" onChange={(event) => patch((value) => ({ ...value, origin: event.target.value }))} />
                    </div>
                  </div>
                </div>
              </details>
              <details>
                <summary>
                  一年几个月
                  <small>
                    {draft.months.length} 个月 · 平年 {yearDays} 天
                  </small>
                  <b>+</b>
                </summary>
                <div className="wclk-dbd">
                  <div className="wclk-rows">
                    {draft.months.map((month, index) => (
                      <div className="wclk-row wclk-mr" key={`m${index}`}>
                        <span className="n">{pad2(index + 1)}</span>
                        {customFace ? (
                          <input
                            className="wclk-in t"
                            aria-label={`第 ${index + 1} 个月的名称`}
                            value={month.name}
                            onChange={(event) =>
                              patch((value) => ({
                                ...value,
                                months: value.months.map((item, position) => (position === index ? { ...item, name: event.target.value } : item)),
                              }))
                            }
                          />
                        ) : (
                          <span className="wclk-face-note">{month.name}</span>
                        )}
                        <input
                          className="wclk-in nm"
                          type="number"
                          min={1}
                          aria-label={`${month.name}的天数`}
                          value={month.days}
                          onChange={(event) =>
                            patch((value) => ({
                              ...value,
                              months: value.months.map((item, position) => (position === index ? { ...item, days: Math.max(1, Number(event.target.value) || 1) } : item)),
                            }))
                          }
                        />
                        <button
                          type="button"
                          className="wclk-x"
                          aria-label="删除这个月"
                          disabled={draft.months.length <= 1}
                          onClick={() => patch((value) => ({ ...value, months: value.months.filter((_, position) => position !== index) }))}
                        >
                          删除
                        </button>
                      </div>
                    ))}
                  </div>
                  <p className="wclk-sum">平年 {yearDays} 天</p>
                  <button type="button" className="wclk-lnk" onClick={() => patch((value) => ({ ...value, months: [...value.months, { name: `第${value.months.length + 1}月`, days: 30 }] }))}>
                    添加一个月
                  </button>
                </div>
              </details>
              <details>
                <summary>
                  一周几天
                  <small>{draft.week.length} 天</small>
                  <b>+</b>
                </summary>
                <div className="wclk-dbd">
                  <div className="wclk-stp" role="group" aria-label="一周几天">
                    <button type="button" aria-label="减少一天" onClick={() => patch((value) => ({ ...value, week: value.week.length > 1 ? value.week.slice(0, -1) : value.week }))}>
                      <SvgIcon name="minus" />
                    </button>
                    <output>{draft.week.length}</output>
                    <button type="button" aria-label="增加一天" onClick={() => patch((value) => ({ ...value, week: [...value.week, `第${value.week.length + 1}日`] }))}>
                      <SvgIcon name="plus" />
                    </button>
                  </div>
                  <div className="wclk-rows">
                    {draft.week.map((name, index) => (
                      <div className="wclk-row wclk-wr2" key={`w${index}`}>
                        <span className="n">{pad2(index + 1)}</span>
                        {customFace ? (
                          <input
                            className="wclk-in t"
                            aria-label={`第 ${index + 1} 日`}
                            value={name}
                            onChange={(event) =>
                              patch((value) => ({
                                ...value,
                                week: value.week.map((item, position) => (position === index ? event.target.value : item)),
                              }))
                            }
                          />
                        ) : (
                          <span className="wclk-face-note">{name}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </details>
              <details>
                <summary>
                  节日与闰期
                  <small>
                    {draft.specialDays.length} 个特殊日{draft.leap.on ? ' · 有闰期' : ''}
                  </small>
                  <b>+</b>
                </summary>
                <div className="wclk-dbd">
                  <div className="wclk-rows">
                    {draft.specialDays.map((day, index) => (
                      <div className="wclk-row wclk-sr" key={`sp${index}`}>
                        <input
                          className="wclk-in t"
                          placeholder="特殊日名称"
                          value={day.name}
                          onChange={(event) =>
                            patch((value) => ({
                              ...value,
                              specialDays: value.specialDays.map((item, position) => (position === index ? { ...item, name: event.target.value } : item)),
                            }))
                          }
                        />
                        <select
                          className="wclk-in"
                          aria-label="月份"
                          value={day.month}
                          onChange={(event) =>
                            patch((value) => ({
                              ...value,
                              specialDays: value.specialDays.map((item, position) => (position === index ? { ...item, month: Number(event.target.value) } : item)),
                            }))
                          }
                        >
                          {draft.months.map((month, position) => (
                            <option key={`spm${position}`} value={position}>
                              {monthName(month.name)}
                            </option>
                          ))}
                        </select>
                        <input
                          className="wclk-in nm"
                          type="number"
                          min={1}
                          aria-label="日"
                          value={day.day}
                          onChange={(event) =>
                            patch((value) => ({
                              ...value,
                              specialDays: value.specialDays.map((item, position) => (position === index ? { ...item, day: Math.max(1, Number(event.target.value) || 1) } : item)),
                            }))
                          }
                        />
                        <button type="button" className="wclk-x" onClick={() => patch((value) => ({ ...value, specialDays: value.specialDays.filter((_, position) => position !== index) }))}>
                          删除
                        </button>
                      </div>
                    ))}
                  </div>
                  <button type="button" className="wclk-lnk" onClick={() => patch((value) => ({ ...value, specialDays: [...value.specialDays, { name: '', month: 0, day: 1 }] }))}>
                    添加特殊日
                  </button>
                  <button
                    type="button"
                    className="wclk-sw"
                    role="switch"
                    aria-checked={draft.leap.on}
                    onClick={() => patch((value) => ({ ...value, leap: { ...value.leap, on: !value.leap.on } }))}
                  >
                    <i />
                    每隔固定年数在年末追加闰期
                  </button>
                  {draft.leap.on ? (
                    <div className="wclk-three">
                      <div className="wclk-f">
                        <label htmlFor="wclk-ly">间隔年数</label>
                        <input
                          id="wclk-ly"
                          className="wclk-in"
                          type="number"
                          min={1}
                          value={draft.leap.every}
                          onChange={(event) => patch((value) => ({ ...value, leap: { ...value.leap, every: Math.max(1, Number(event.target.value) || 1) } }))}
                        />
                      </div>
                      <div className="wclk-f">
                        <label htmlFor="wclk-ld">闰期天数</label>
                        <input
                          id="wclk-ld"
                          className="wclk-in"
                          type="number"
                          min={1}
                          value={draft.leap.days}
                          onChange={(event) => patch((value) => ({ ...value, leap: { ...value.leap, days: Math.max(1, Number(event.target.value) || 1) } }))}
                        />
                      </div>
                      <div className="wclk-f">
                        <label htmlFor="wclk-ln">名称</label>
                        <input
                          id="wclk-ln"
                          className="wclk-in t"
                          placeholder="闰期"
                          value={draft.leap.name}
                          onChange={(event) => patch((value) => ({ ...value, leap: { ...value.leap, name: event.target.value } }))}
                        />
                      </div>
                    </div>
                  ) : null}
                </div>
              </details>
            </div>
          </section>
        ) : null}

        <div className="wclk-dock">
          <span className={'wclk-tag ' + (dirty ? 'no' : 'ok')}>{dirty ? '尚未写入。' : '已写入这个世界的时间引擎。'}</span>
          <div>
            <button type="button" className="wclk-btn ghost" disabled={!dirty} onClick={() => setDraft(saved)}>
              放弃未写入的改动
            </button>
            <button type="button" className="wclk-btn go" disabled={!dirty} onClick={requestSave}>
              写入引擎
            </button>
          </div>
        </div>
        <p className="wclk-foot">核对该世界时间引擎此刻走到哪里，并编辑怎么走。</p>
      </div>

      {confirmRemap ? (
        <div className="wclk-warn-scrim" role="presentation">
          <div className="wclk-warn" role="alertdialog" aria-modal="true" aria-labelledby="wclk-remap-title">
            <h3 id="wclk-remap-title">旧事件的日期显示会变</h3>
            <p>你改了月份天数、一周结构、闰期或一天有几小时。已经落盘的光锥和日程会按新规则换算，顺序不变，年月日和钟点可能对不上原来那一行字。</p>
            <div className="ac">
              <button type="button" className="wclk-btn ghost" onClick={() => setConfirmRemap(false)}>
                先不改
              </button>
              <button type="button" className="wclk-btn go" onClick={() => void write(draft)}>
                仍要保存
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {confirmSync ? (
        <div className="wclk-warn-scrim" role="presentation">
          <div className="wclk-warn" role="alertdialog" aria-modal="true" aria-labelledby="wclk-sync-title">
            <h3 id="wclk-sync-title">此刻会回到设备时间</h3>
            <p>引擎将关掉，这个世界的「现在」跟你的设备走。已经记下的事件仍按刻度留着，只是不再用世界钟来对此刻。</p>
            <div className="ac">
              <button type="button" className="wclk-btn ghost" onClick={() => setConfirmSync(false)}>
                先不改
              </button>
              <button
                type="button"
                className="wclk-btn go"
                onClick={() => {
                  setConfirmSync(false);
                  void write(draft);
                }}
              >
                仍要跟现实一样
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
