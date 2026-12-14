import { useEffect, useId, useState } from 'react';
import { catalogEntry } from '../../data/appInstalls';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const SPARK = 'M50 0C53 38 62 47 100 50 62 53 53 62 50 100 47 62 38 53 0 50 38 47 47 38 50 0Z';
const CORNERS = 'M10 20V10H20M180 10H190V20M190 180V190H180M20 190H10V180';

function pad(n: number) {
  return n < 10 ? `0${n}` : String(n);
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);
  return reduced;
}

function useClock() {
  const reduced = useReducedMotion();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), reduced ? 1000 : 40);
    return () => window.clearInterval(id);
  }, [reduced]);
  const seconds = now.getSeconds() + now.getMilliseconds() / 1000;
  const minutes = now.getMinutes() + seconds / 60;
  const hours = (now.getHours() % 12) + minutes / 60;
  return {
    now,
    reduced,
    hour: hours * 30,
    minute: minutes * 6,
    second: now.getSeconds() * 6,
    code: `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}:${pad(Math.floor(now.getMilliseconds() / 40))}`,
  };
}

function Marks({ night }: { night?: boolean }) {
  return <path d={CORNERS} fill="none" stroke={night ? 'rgba(242,241,236,.5)' : 'rgba(22,22,22,.4)'} />;
}

function MessageIcon() {
  const raw = useId();
  const uid = raw.replace(/:/g, '');
  return (
    <svg className="sea-ico is-night" viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <clipPath id={`${uid}cl`}>
          <rect x="0" y="0" width="80" height="200" />
        </clipPath>
        <clipPath id={`${uid}cr`}>
          <rect x="80" y="0" width="120" height="200" />
        </clipPath>
      </defs>
      <g className="sea-d1">
        <g clipPath={`url(#${uid}cl)`}>
          <text className="sea-f sea-sf" x="10" y="196" fontSize="190">
            信
          </text>
        </g>
      </g>
      <g className="sea-d2">
        <g clipPath={`url(#${uid}cr)`}>
          <text className="sea-f sea-sf" x="10" y="196" fontSize="190">
            信
          </text>
        </g>
      </g>
      <g style={{ mixBlendMode: 'difference' }}>
        <rect className="sea-f sea-ln" x="26" y="92" width="148" height="5" style={{ ['--w' as string]: '0s' }} />
        <rect className="sea-f sea-ln" x="26" y="106" width="112" height="5" style={{ ['--w' as string]: '.7s' }} />
        <rect className="sea-f sea-ln" x="26" y="120" width="76" height="5" style={{ ['--w' as string]: '1.4s' }} />
      </g>
      <rect className="sea-r sea-cur" x="26" y="118" width="7" height="9" />
      <text className="sea-mo" x="26" y="26">
        信息 / MSG
      </text>
      <text className="sea-mo" transform="translate(190 148) rotate(90)">
        No-001
      </text>
      <rect className="sea-r" x="176" y="22" width="8" height="8" />
      <Marks night />
    </svg>
  );
}

function CalendarIcon() {
  const { now } = useClock();
  const day = pad(now.getDate());
  const origin = new Date(now.getFullYear(), now.getMonth(), 1).getDay() + now.getDate() - 1;
  const tx = 16 + 24 * (origin % 7);
  const ty = 52 + 24 * Math.min(4, Math.floor(origin / 7));
  const uid = useId().replace(/:/g, '');
  return (
    <svg className="sea-ico" viewBox="0 0 200 200" aria-hidden="true">
      <rect className="sea-f" width="200" height="34" />
      <text className="sea-mo sea-on-ink" x="16" y="21" fontSize="7">
        {MONTHS[now.getMonth()]} · {now.getFullYear()}
      </text>
      <rect className="sea-r" x="176" y="13" width="8" height="8" />
      <g className="sea-mo" textAnchor="middle">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((label, index) => (
          <text key={`${label}${index}`} x={28 + index * 24} y="47">
            {label}
          </text>
        ))}
      </g>
      <defs>
        <pattern id={`${uid}hc`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="1" height="5" fill="currentColor" opacity=".5" />
        </pattern>
      </defs>
      <rect x={tx} y={ty} width="24" height="24" fill={`url(#${uid}hc)`} />
      <path
        className="sea-k"
        strokeWidth=".6"
        opacity=".55"
        d="M16 52V172M40 52V172M64 52V172M88 52V172M112 52V172M136 52V172M160 52V172M184 52V172M16 52H184M16 76H184M16 100H184M16 124H184M16 148H184M16 172H184"
      />
      <text className="sea-f sea-sf sea-d1" x="64" y="150" textAnchor="middle" fontSize="104">
        {day[0]}
      </text>
      <text className="sea-f sea-sf sea-d2" x="134" y="150" textAnchor="middle" fontSize="104">
        {day[1]}
      </text>
      <rect className="sea-r sea-sc" x="0" y="52" width="200" height="1.2" style={{ ['--d' as string]: '120px' }} />
      <rect className="sea-r" x="170" y="178" width="8" height="8" />
      <text className="sea-mo" x="16" y="186">
        No-002 ✦ CALENDAR
      </text>
      <Marks />
    </svg>
  );
}

function WorldIcon() {
  const uid = useId().replace(/:/g, '');
  return (
    <svg className="sea-ico is-night" viewBox="0 0 200 200" aria-hidden="true">
      <text className="sea-og" x="-20" y="206">
        界
      </text>
      <circle cx="100" cy="98" r="52" className="sea-b" opacity=".8" />
      <ellipse className="sea-k sea-mr" cx="100" cy="98" rx="52" ry="52" strokeWidth=".8" />
      <ellipse className="sea-k sea-mr" cx="100" cy="98" rx="52" ry="52" strokeWidth=".8" style={{ animationDelay: '-3s' }} />
      <ellipse className="sea-k sea-mr" cx="100" cy="98" rx="52" ry="52" strokeWidth=".8" style={{ animationDelay: '-6s' }} />
      <circle className="sea-k" cx="100" cy="98" r="52" strokeWidth="1.3" />
      <path className="sea-k" strokeWidth=".6" d="M48 98H152M56 72H144M56 124H144M76 52H124M76 144H124" />
      <g className="sea-rt" style={{ ['--o' as string]: '100px 98px' }}>
        <path id={`${uid}rg`} d="M100 98m-72 0a72 72 0 1 1 144 0a72 72 0 1 1-144 0" fill="none" />
        <text className="sea-mo" fontSize="6.4">
          <textPath href={`#${uid}rg`}>
            面 · 线 · 点 WORLD No-003 世界由三样东西搭成 面 · 线 · 点 WORLD No-003 世界由三样东西搭成 面 · 线 · 点 WORLD
            No-003
          </textPath>
        </text>
      </g>
      <circle className="sea-k sea-rt sea-rv" cx="100" cy="98" r="82" strokeWidth=".7" strokeDasharray="2 4" style={{ ['--o' as string]: '100px 98px' }} />
      <rect className="sea-r sea-bl" x="123" y="73" width="6" height="6" />
      <g className="sea-cx" style={{ ['--o' as string]: '126px 76px' }}>
        <path className="sea-k" stroke="var(--red)" strokeWidth="1" d="M126 60V66M126 86V92M110 76H116M136 76H142" />
      </g>
      <path className="sea-f" transform="translate(22 22) scale(.12)" d={SPARK} />
      <text className="sea-mo" transform="translate(190 130) rotate(90)">
        世界 · 容器
      </text>
      <Marks night />
    </svg>
  );
}

function CharacterIcon() {
  const uid = useId().replace(/:/g, '');
  const { code } = useClock();
  return (
    <svg className="sea-ico" viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <pattern id={`${uid}dot`} width="4" height="4" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.4" fill="currentColor" />
        </pattern>
        <linearGradient id={`${uid}fg`} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".95" stopColor="#fff" stopOpacity=".12" />
        </linearGradient>
        <mask id={`${uid}mk`}>
          <rect width="200" height="200" fill={`url(#${uid}fg)`} />
        </mask>
        <linearGradient id={`${uid}sb`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".22" />
        </linearGradient>
      </defs>
      <text className="sea-og" x="104" y="208">
        人
      </text>
      <g mask={`url(#${uid}mk)`}>
        <circle cx="100" cy="84" r="30" fill={`url(#${uid}dot)`} />
        <ellipse cx="100" cy="176" rx="58" ry="46" fill={`url(#${uid}dot)`} />
        <circle cx="92" cy="80" r="30" fill="currentColor" opacity=".16" />
      </g>
      <rect className="sea-k" x="26.5" y="34.5" width="147" height="139" strokeWidth="1" />
      <rect className="sea-b sea-k" x="20" y="28" width="12" height="12" />
      <rect className="sea-b sea-k" x="168" y="168" width="12" height="12" />
      <g className="sea-cx" style={{ ['--o' as string]: '100px 84px' }}>
        <path className="sea-k" strokeWidth="1" d="M100 36V46M100 122V132M52 84H62M138 84H148" />
      </g>
      <circle className="sea-k sea-rt sea-rv" cx="100" cy="84" r="40" strokeWidth=".7" strokeDasharray="2 3" style={{ ['--o' as string]: '100px 84px' }} />
      <rect className="sea-sc" x="27" y="35" width="146" height="16" fill={`url(#${uid}sb)`} style={{ ['--d' as string]: '106px' }} />
      <circle className="sea-r sea-bl" cx="146" cy="46" r="3" />
      <text className="sea-mo" x="152" y="48.4">
        REC
      </text>
      <text className="sea-mo" x="34" y="166">
        {code}
      </text>
      <text className="sea-mo" x="26" y="24">
        CAM-04 ✦ 角色 No-004
      </text>
      <Marks />
    </svg>
  );
}

function ThreadsIcon() {
  const uid = useId().replace(/:/g, '');
  const reduced = useReducedMotion();
  return (
    <svg className="sea-ico" viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <radialGradient id={`${uid}pn`} cx=".35" cy=".3" r=".75">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".3" stopColor="#c9c9c9" />
          <stop offset=".72" stopColor="#5a5a5a" />
          <stop offset="1" stopColor="#222" />
        </radialGradient>
        <filter id={`${uid}bz`}>
          <feGaussianBlur stdDeviation="1.8" />
        </filter>
        <path id={`${uid}t1`} d="M38 62Q101 90 164 48">
          {reduced ? null : (
            <animate
              attributeName="d"
              dur="6s"
              repeatCount="indefinite"
              values="M38 62Q101 90 164 48;M38 62Q101 98 164 48;M38 62Q101 90 164 48"
            />
          )}
        </path>
        <path id={`${uid}t2`} d="M164 48Q150 110 118 148">
          {reduced ? null : (
            <animate
              attributeName="d"
              dur="7s"
              repeatCount="indefinite"
              values="M164 48Q150 110 118 148;M164 48Q158 112 118 148;M164 48Q150 110 118 148"
            />
          )}
        </path>
        <path id={`${uid}t3`} d="M118 148Q70 140 38 62">
          {reduced ? null : (
            <animate
              attributeName="d"
              dur="5s"
              repeatCount="indefinite"
              values="M118 148Q70 140 38 62;M118 148Q62 146 38 62;M118 148Q70 140 38 62"
            />
          )}
        </path>
      </defs>
      <text className="sea-og" x="70" y="206">
        线
      </text>
      <path className="sea-k" strokeWidth=".5" opacity=".4" d="M0 50H200M0 100H200M0 150H200M50 0V200M100 0V200M150 0V200" />
      <g fill="none">
        <use href={`#${uid}t1`} transform="translate(4 7)" stroke="rgba(0,0,0,.6)" strokeWidth="3" filter={`url(#${uid}bz)`} />
        <use href={`#${uid}t2`} transform="translate(4 7)" stroke="rgba(0,0,0,.6)" strokeWidth="3" filter={`url(#${uid}bz)`} />
        <use href={`#${uid}t3`} transform="translate(4 7)" stroke="rgba(0,0,0,.6)" strokeWidth="3" filter={`url(#${uid}bz)`} />
        <use href={`#${uid}t1`} stroke="#7d0f15" strokeWidth="2.8" />
        <use href={`#${uid}t1`} stroke="rgba(255,110,100,.6)" strokeWidth="2.8" strokeDasharray="1.3 3.4" />
        <use href={`#${uid}t1`} stroke="rgba(255,205,195,.55)" strokeWidth=".8" transform="translate(-.7 -.8)" />
        <use href={`#${uid}t2`} stroke="#7d0f15" strokeWidth="2.8" />
        <use href={`#${uid}t2`} stroke="rgba(255,110,100,.6)" strokeWidth="2.8" strokeDasharray="1.3 3.4" />
        <use href={`#${uid}t2`} stroke="rgba(255,205,195,.55)" strokeWidth=".8" transform="translate(-.7 -.8)" />
        <use href={`#${uid}t3`} stroke="#7d0f15" strokeWidth="2.8" />
        <use href={`#${uid}t3`} stroke="rgba(255,110,100,.6)" strokeWidth="2.8" strokeDasharray="1.3 3.4" />
        <use href={`#${uid}t3`} stroke="rgba(255,205,195,.55)" strokeWidth=".8" transform="translate(-.7 -.8)" />
      </g>
      <g>
        <circle cx="41" cy="68" r="5.5" fill="rgba(0,0,0,.45)" filter={`url(#${uid}bz)`} />
        <circle cx="167" cy="54" r="5.5" fill="rgba(0,0,0,.45)" filter={`url(#${uid}bz)`} />
        <circle cx="121" cy="154" r="5.5" fill="rgba(0,0,0,.45)" filter={`url(#${uid}bz)`} />
        <ellipse cx="38" cy="62" rx="8" ry="5" transform="rotate(-25 38 62)" fill="none" stroke="#7d0f15" />
        <ellipse cx="164" cy="48" rx="8" ry="5" transform="rotate(-25 164 48)" fill="none" stroke="#7d0f15" />
        <ellipse cx="118" cy="148" rx="8" ry="5" transform="rotate(-25 118 148)" fill="none" stroke="#7d0f15" />
        <circle cx="38" cy="62" r="5" fill={`url(#${uid}pn)`} />
        <circle cx="164" cy="48" r="5" fill={`url(#${uid}pn)`} />
        <circle cx="118" cy="148" r="5" fill={`url(#${uid}pn)`} />
      </g>
      <rect className="sea-r sea-bl" x="170" y="176" width="8" height="8" />
      <text className="sea-mo" x="26" y="25">
        No-005 ✦ THREADS
      </text>
      <text className="sea-mo" transform="translate(190 34) rotate(90)">
        线索 · 关系正在被拉出
      </text>
      <Marks />
    </svg>
  );
}

function ClockIcon() {
  const { hour, minute, second, code } = useClock();
  return (
    <svg className="sea-ico is-night" viewBox="0 0 200 200" aria-hidden="true">
      <text className="sea-og" x="62" y="206">
        时
      </text>
      <circle className="sea-b" cx="100" cy="100" r="72" opacity=".85" />
      <circle className="sea-k" cx="100" cy="100" r="72" strokeWidth="1" />
      <circle className="sea-k" cx="100" cy="100" r="62" strokeWidth="5" strokeDasharray="1 5.49" opacity=".8" />
      <circle className="sea-k" cx="100" cy="100" r="62" strokeWidth="9" strokeDasharray="1.8 30.8" opacity=".95" />
      <circle className="sea-k sea-rt" cx="100" cy="100" r="84" strokeWidth=".7" strokeDasharray="2 4" style={{ ['--o' as string]: '100px 100px' }} />
      <g className="sea-rt sea-rv" style={{ ['--o' as string]: '100px 100px' }}>
        <path className="sea-f" transform="translate(94 14) scale(.12)" d={SPARK} />
      </g>
      <g transform={`rotate(${hour} 100 100)`}>
        <rect className="sea-f" x="98.5" y="66" width="3" height="38" />
      </g>
      <g transform={`rotate(${minute} 100 100)`}>
        <rect className="sea-f" x="99" y="46" width="2" height="58" />
      </g>
      <g transform={`rotate(${second} 100 100)`}>
        <rect className="sea-r" x="99.5" y="40" width="1" height="78" />
        <rect className="sea-r" x="98" y="36" width="4" height="8" />
      </g>
      <rect className="sea-b sea-k" x="96" y="96" width="8" height="8" strokeWidth="1" />
      <text className="sea-mo sea-on-ink" x="26" y="186">
        {code}
      </text>
      <text className="sea-mo" x="26" y="25">
        No-006 ✦ WORLD CLOCK
      </text>
      <text className="sea-mo" transform="translate(190 34) rotate(90)">
        世界时钟 · 与现实联动
      </text>
      <Marks night />
    </svg>
  );
}

function IdentityIcon() {
  const uid = useId().replace(/:/g, '');
  return (
    <svg className="sea-ico" viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <pattern id={`${uid}ht`} width="5" height="5" patternUnits="userSpaceOnUse">
          <circle cx="2.5" cy="2.5" r="1.15" fill="currentColor" />
        </pattern>
      </defs>
      <text className="sea-og" x="78" y="206">
        我
      </text>
      <rect className="sea-k" x="22" y="28" width="156" height="148" strokeWidth="1" />
      <rect className="sea-b sea-k" x="16" y="22" width="12" height="12" />
      <rect className="sea-b sea-k" x="172" y="166" width="12" height="12" />
      <text className="sea-sf sea-f" x="58" y="92" fontSize="64">
        身
      </text>
      <text className="sea-sf" x="118" y="148" fontSize="58" fill={`url(#${uid}ht)`} stroke="none">
        份
      </text>
      <g className="sea-mo">
        <text x="58" y="48">
          NAME · 未填
        </text>
        <text x="58" y="166">
          仅用户自己 · No-005
        </text>
      </g>
      <rect className="sea-r" x="158" y="40" width="12" height="12" transform="rotate(-12 164 46)" />
      <Marks />
    </svg>
  );
}

function LightconeIcon() {
  return (
    <svg className="sea-ico is-night" viewBox="0 0 200 200" aria-hidden="true">
      <text className="sea-og" x="52" y="206">
        锥
      </text>
      <path className="sea-k" strokeWidth=".6" opacity=".45" d="M20 168H180M100 28V176" />
      <path className="sea-k" d="M100 36 L168 168 H32 Z" fill="none" strokeWidth="1.1" />
      <g fill="currentColor">
        {Array.from({ length: 42 }, (_, i) => {
          const row = Math.floor(i / 6);
          const col = i % 6;
          const t = (row + 1) / 8;
          const span = 18 + t * 92;
          const x = 100 - span / 2 + (col + 0.5) * (span / 6);
          const y = 48 + row * 16;
          return <circle key={i} cx={x} cy={y} r={1.1 + t} opacity={0.35 + t * 0.5} />;
        })}
      </g>
      <path className="sea-f" transform="translate(88 22) scale(.14)" d={SPARK} />
      <circle className="sea-r" cx="100" cy="168" r="4" />
      <text className="sea-mo" x="24" y="24">
        No-007 ✦ LIGHT CONE
      </text>
      <text className="sea-mo" transform="translate(190 40) rotate(90)">
        已发生 · 不可撤回
      </text>
      <Marks night />
    </svg>
  );
}

function PendingIcon({ name, latin }: { name: string; latin: string }) {
  return (
    <svg className="sea-ico is-pending" viewBox="0 0 200 200" aria-hidden="true">
      <rect className="sea-k" x="18" y="18" width="164" height="164" strokeWidth="1" />
      <rect className="sea-b sea-k" x="12" y="12" width="12" height="12" />
      <rect className="sea-b sea-k" x="176" y="176" width="12" height="12" />
      <text className="sea-mo" x="32" y="48">
        待参考 · PLACEHOLDER
      </text>
      <text className="sea-sf sea-f" x="32" y="118" fontSize="36">
        {name}
      </text>
      <text className="sea-mo" x="32" y="142">
        {latin}
      </text>
      <text className="sea-mo" x="32" y="176">
        图标母版未到 · 不编造
      </text>
    </svg>
  );
}

export function StoreAppIcon({ appId }: { appId: string }) {
  const entry = catalogEntry(appId);
  if (appId === 'message') return <MessageIcon />;
  if (appId === 'calendar') return <CalendarIcon />;
  if (appId === 'settings') return <WorldIcon />;
  if (appId === 'roster') return <CharacterIcon />;
  if (appId === 'time') return <ClockIcon />;
  if (appId === 'identity') return <IdentityIcon />;
  if (appId === 'lightcone') return <LightconeIcon />;
  if (appId === 'thread' || appId === 'threads') return <ThreadsIcon />;
  return <PendingIcon name={entry?.name ?? '未名'} latin={entry?.latin ?? appId} />;
}
