import { useEffect, useMemo, useRef, useState } from 'react';
import type { CharacterRecord, WorldIdentity, WorldRecord } from '../../data/db';
import { putWorld } from '../../data/worldRepository';
import { engineSummary } from './timeEngine';
import './world-info.css';

type SecKey = 'bg' | 'era' | 'mood' | 'place' | 'rules' | 'hooks';
type Draft = Record<SecKey, string[]>;

const SECS: Array<{ k: SecKey; n: string; en: string; use: string; ph: string }> = [
  { k: 'bg', n: '背景', en: 'Premise', use: '这个世界从哪里开始。决定地点、氛围，以及每个角色的出发点。', ph: '一个地方，加上一件和现实不一样的事。' },
  { k: 'era', n: '时代', en: 'Era', use: '影响用词和器物。历法与流速只在世界时钟里改。', ph: '真实的年代、架空的年代，或者没有年代。' },
  { k: 'mood', n: '氛围', en: 'Mood', use: '叙述的节奏、描写的密度和对白的温度。', ph: '天气、声音、节奏，写几个感官词也可以。' },
  { k: 'place', n: '地点', en: 'Places', use: '故事发生的地方。每个地点写一两句就够。', ph: '写一个地点，说说它是什么样子。' },
  { k: 'rules', n: '运行规则', en: 'Rules', use: '这里和现实有什么不一样。每条只写一件事。', ph: '写一条规则。' },
  { k: 'hooks', n: '故事线索', en: 'Threads', use: '还没有解开的事。只写谜面，不写谜底，让角色自己去发现。', ph: '写一件没有解开的事。' },
];

function countChars(value: string) {
  return value.replace(/\s/g, '').length;
}

function splitText(value: string | undefined) {
  return (value ?? '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function joinText(lines: string[]) {
  return lines.map((line) => line.trim()).filter(Boolean).join('\n');
}

function fromWorld(world: WorldRecord): Draft {
  return {
    bg: splitText(world.description),
    era: world.eraNotes?.length ? [...world.eraNotes] : [],
    mood: world.mood?.length ? [...world.mood] : [],
    place: world.places?.length ? [...world.places] : [],
    rules: splitText(world.rules),
    hooks: (world.loreEntries ?? []).map((entry) => entry.content).filter(Boolean),
  };
}

function StarMark() {
  return (
    <svg className="mk" viewBox="0 0 100 100" aria-hidden="true">
      <path d="M50 0C53 38 62 47 100 50 62 53 53 62 50 100 47 62 38 53 0 50 38 47 47 38 50 0Z" />
    </svg>
  );
}

function Crosshair({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="12" />
      <path d="M0 20h40M20 0v40" />
    </svg>
  );
}

function Entry({
  section,
  index,
  value,
  onChange,
  onCopy,
  onDelete,
}: {
  section: (typeof SECS)[number];
  index: number;
  value: string;
  onChange: (value: string) => void;
  onCopy: () => void;
  onDelete: () => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <article className="wi-en">
      {section.k === 'rules' ? <StarMark /> : null}
      <textarea
        ref={ref}
        rows={1}
        aria-label={`${section.n} 第${index + 1}条`}
        placeholder={section.ph}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <div className="wi-ea">
        <span className="tools">
          <button type="button" onClick={onCopy}>
            复制
          </button>
          <button type="button" className="del" onClick={onDelete}>
            删除
          </button>
        </span>
        <span className="cnt">{countChars(value)} 字</span>
      </div>
    </article>
  );
}

function SectionBody({
  section,
  lines,
  eraLine,
  photo,
  onAdd,
  onChange,
  onCopy,
  onDelete,
  onSuggest,
}: {
  section: (typeof SECS)[number];
  lines: string[];
  eraLine?: string;
  photo?: boolean;
  onAdd: () => void;
  onChange: (index: number, value: string) => void;
  onCopy: (index: number) => void;
  onDelete: (index: number) => void;
  onSuggest: () => void;
}) {
  const head = (
    <>
      <div className="wi-sh">
        <h2>{section.n}</h2>
        <i>{section.en}</i>
      </div>
      <p className="wi-use">{section.use}</p>
      {eraLine ? <p className="wi-clock">{eraLine}</p> : null}
      <div className="wi-sact">
        <button className="wi-lk" type="button" onClick={onAdd}>
          添加一条
        </button>
        <button className="wi-lk ai" type="button" onClick={onSuggest}>
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <path d="M50 0C53 38 62 47 100 50 62 53 53 62 50 100 47 62 38 53 0 50 38 47 47 38 50 0Z" />
          </svg>
          让 AI 提议
        </button>
      </div>
      {photo ? (
        <div className="wi-ph" aria-hidden="true">
          <Crosshair />
        </div>
      ) : null}
    </>
  );
  const body = (
    <div className="ens">
      {lines.length ? (
        lines.map((line, index) => (
          <Entry
            key={`${section.k}-${index}`}
            section={section}
            index={index}
            value={line}
            onChange={(value) => onChange(index, value)}
            onCopy={() => onCopy(index)}
            onDelete={() => onDelete(index)}
          />
        ))
      ) : (
        <p className="wi-empty">这里还空着。写一条，或者让 AI 先提议一个。</p>
      )}
    </div>
  );
  if (section.k === 'hooks') {
    return (
      <section className="wi-sec" id="s-hooks">
        <div className="l">{head}</div>
        <div className="l">{body}</div>
      </section>
    );
  }
  if (section.k === 'bg') {
    return (
      <section className="wi-sec wi-s-bg" id="s-bg">
        <div>{head}</div>
        <div>{body}</div>
      </section>
    );
  }
  return (
    <section className={`wi-sec wi-s-${section.k}`} id={`s-${section.k}`}>
      {head}
      {body}
    </section>
  );
}

export function WorldInfoApp({
  world,
  onWorld,
  onClose,
}: {
  world: WorldRecord;
  identity?: WorldIdentity;
  characters: CharacterRecord[];
  onWorld: (world: WorldRecord) => void;
  onClose: () => void;
  onOpenRoster: (characterId?: string) => void;
}) {
  const [name, setName] = useState(world.name);
  const [draft, setDraft] = useState<Draft>(() => fromWorld(world));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [savedAt, setSavedAt] = useState('');
  const [navOn, setNavOn] = useState<SecKey>('bg');
  const toastTimer = useRef(0);
  const nameRef = useRef<HTMLHeadingElement>(null);

  const eraLine = engineSummary(world.timeEngine);
  const counts = useMemo(() => {
    const map = {} as Record<SecKey, number>;
    for (const sec of SECS) map[sec.k] = draft[sec.k].filter((line) => line.trim()).length;
    return map;
  }, [draft]);
  const charTotal = useMemo(
    () => SECS.reduce((sum, sec) => sum + draft[sec.k].reduce((n, line) => n + countChars(line), 0), 0),
    [draft],
  );

  useEffect(() => {
    if (nameRef.current) nameRef.current.textContent = world.name;
  }, [world.id]);

  useEffect(() => {
    const nodes = SECS.map((sec) => document.getElementById(`s-${sec.k}`)).filter(Boolean) as HTMLElement[];
    if (!nodes.length || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((entry) => entry.isIntersecting);
        if (!hit) return;
        const key = hit.target.id.replace('s-', '') as SecKey;
        setNavOn(key);
      },
      { rootMargin: '-20% 0px -70% 0px' },
    );
    nodes.forEach((node) => io.observe(node));
    return () => io.disconnect();
  }, []);

  function ping(text: string) {
    setToast(text);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2200);
  }

  function mark() {
    setDirty(true);
  }

  function setLines(key: SecKey, lines: string[]) {
    setDraft((prev) => ({ ...prev, [key]: lines }));
    mark();
  }

  async function save() {
    setBusy(true);
    try {
      const bg = draft.bg.map((line) => line.trim()).filter(Boolean);
      const era = draft.era.map((line) => line.trim()).filter(Boolean);
      const mood = draft.mood.map((line) => line.trim()).filter(Boolean);
      const place = draft.place.map((line) => line.trim()).filter(Boolean);
      const rules = draft.rules.map((line) => line.trim()).filter(Boolean);
      const hooks = draft.hooks.map((line) => line.trim()).filter(Boolean);
      const old = world.loreEntries ?? [];
      const loreEntries = hooks.map((content, index) => {
        const prev = old[index];
        return {
          id: prev?.id ?? crypto.randomUUID(),
          keys: prev?.keys?.length ? prev.keys : [content.slice(0, 8)],
          content,
          ai: prev?.ai,
        };
      });
      const next: WorldRecord = {
        ...world,
        name: name.replace(/\n/g, '').trim() || '未名',
        description: joinText(bg),
        eraNotes: era,
        mood,
        places: place,
        rules: joinText(rules),
        loreEntries,
        updatedAt: Date.now(),
      };
      await putWorld(next);
      onWorld(next);
      setDraft(fromWorld(next));
      setName(next.name);
      setDirty(false);
      const now = new Date();
      setSavedAt(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
      ping('已保存修改');
      if (nameRef.current) nameRef.current.textContent = next.name;
    } finally {
      setBusy(false);
    }
  }

  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        void saveRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  async function copyLine(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      ping('已复制');
    } catch {
      ping('复制失败，请手动选中');
    }
  }

  function sectionHandlers(key: SecKey) {
    return {
      onAdd: () => setLines(key, [...draft[key], '']),
      onChange: (index: number, value: string) => {
        const next = [...draft[key]];
        next[index] = value;
        setLines(key, next);
      },
      onCopy: (index: number) => void copyLine(draft[key][index] ?? ''),
      onDelete: (index: number) => setLines(key, draft[key].filter((_, i) => i !== index)),
      onSuggest: () => ping('生成还没接到这一页。先自己写一条。'),
    };
  }

  return (
    <section className="wi" aria-label="世界信息">
      <header className="wi-hero">
        <p className="wi-hm">
          <span>意识之海</span>
          <span>世界信息</span>
          <span className={`rec${dirty ? ' d' : ''}`}>{dirty ? '未保存' : '已保存'}</span>
          <button type="button" className="wi-close" onClick={onClose} aria-label="关闭世界信息">
            关闭
          </button>
        </p>
        <div className="wi-ttl">
          <h1
            ref={nameRef}
            contentEditable
            suppressContentEditableWarning
            spellCheck={false}
            aria-label="世界名称，可直接修改"
            onInput={(event) => {
              setName(event.currentTarget.textContent?.replace(/\n/g, '') ?? '');
              mark();
            }}
          />
        </div>
        <aside className="wi-vf" aria-label="世界概况">
          <small>VIEW</small>
          <div>
            <b>{name.trim() || '未命名'}</b>
            <br />
            {counts.place} 个地点 · {counts.rules} 条规则
            <br />
            {counts.hooks} 条线索 · {charTotal} 字
          </div>
        </aside>
        <Crosshair className="wi-cx" />
        <i className="wi-ring" aria-hidden="true" />
        <span className="wi-vtxt" aria-hidden="true">
          点击世界名可直接修改
        </span>
      </header>

      <nav className="wi-nav" aria-label="世界信息目录">
        {SECS.map((sec) => (
          <a key={sec.k} href={`#s-${sec.k}`} className={navOn === sec.k ? 'on' : ''} data-k={sec.k}>
            {sec.n}
            <em>{counts[sec.k]}</em>
          </a>
        ))}
        <span className="sv">{savedAt ? `上次保存 ${savedAt}` : ''}</span>
      </nav>

      <main className="wi-paper">
        {SECS.filter((sec) => sec.k !== 'hooks').map((sec) => (
          <SectionBody
            key={sec.k}
            section={sec}
            lines={draft[sec.k]}
            eraLine={sec.k === 'era' ? eraLine : undefined}
            photo={sec.k === 'bg'}
            {...sectionHandlers(sec.k)}
          />
        ))}
      </main>

      <section className="wi-night">
        <div className="wi-grain" aria-hidden="true" />
        <svg className="wi-thread" viewBox="0 0 420 210" aria-hidden="true">
          <defs>
            <filter id="wi-bl">
              <feGaussianBlur stdDeviation="1.8" />
            </filter>
          </defs>
          <path d="M410 22 C330 130 170 150 40 60" fill="none" stroke="#000" strokeOpacity=".7" strokeWidth="3" transform="translate(5 8)" filter="url(#wi-bl)" />
          <path d="M410 22 C330 130 170 150 40 60" fill="none" stroke="#7d0f15" strokeWidth="2.8" />
          <path d="M410 22 C330 130 170 150 40 60" fill="none" stroke="#ff6e64" strokeOpacity=".6" strokeWidth="2.8" strokeDasharray="1.3 3.4" />
          <path d="M410 21 C330 129 170 149 40 59" fill="none" stroke="#ffcdc3" strokeOpacity=".5" strokeWidth=".8" />
          <circle cx="410" cy="22" r="6" fill="#d8d7d2" />
          <circle cx="40" cy="60" r="6" fill="#d8d7d2" />
        </svg>
        <div className="in">
          <SectionBody section={SECS[5]} lines={draft.hooks} {...sectionHandlers('hooks')} />
        </div>
      </section>

      <div className="wi-dock">
        <span>{dirty ? '有未保存的修改' : `共 ${Object.values(counts).reduce((a, b) => a + b, 0)} 条，${charTotal} 字`}</span>
        <button className="wi-btn" type="button" disabled={busy} onClick={() => void save()}>
          保存修改
        </button>
      </div>
      <p className={`wi-toast${toast ? ' on' : ''}`} role="status">
        {toast}
      </p>
    </section>
  );
}
