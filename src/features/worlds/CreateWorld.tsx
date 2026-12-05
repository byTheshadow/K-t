import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { DraftSource, WorldGenerationMode } from './worldGeneration';
import { DirectionPlot, WorldForgeAmbience } from './createWorldAtmosphere';
import '../../styles/world-creation.css';

type Section = 'entry' | 'world' | 'characters' | 'identity';

type Field = {
  label: string;
  english: string;
  question: string;
  usage: string;
  hint: string;
  value: string;
  source: DraftSource;
  required?: boolean;
};

type Candidate = { id: string; name: string; profile: string; selected: boolean };

const STEP_ORDER: Section[] = ['entry', 'world', 'characters', 'identity'];

const STEP_RAIL: Record<Section, string> = {
  entry: '起点',
  world: '世界',
  characters: '角色',
  identity: '身份',
};

const SECTION_META: Record<
  Section,
  { number: string; kicker: string; name: string; latin: string; task: string; taskNote: string; state: string }
> = {
  entry: {
    number: '00',
    kicker: '开始之前',
    name: '新的世界',
    latin: 'A New World',
    task: '选一个起点',
    taskNote: '先有世界，还是先有人？两边最后都会得到完整的世界。',
    state: '待选择',
  },
  world: {
    number: '01',
    kicker: '第 01 步 · 世界草案',
    name: '世界设定',
    latin: 'The Setting',
    task: '写一句背景，或逐项决定 AI 的提议',
    taskNote: '',
    state: '可继续',
  },
  characters: {
    number: '02',
    kicker: '第 02 步 · 世界草案',
    name: '角色候选',
    latin: 'The Cast',
    task: '选择、编辑或换掉候选角色',
    taskNote: '',
    state: '可继续',
  },
  identity: {
    number: '03',
    kicker: '第 03 步 · 世界草案',
    name: '你的身份',
    latin: 'Who You Are',
    task: '决定你是谁，或者先跳过',
    taskNote: '',
    state: '可跳过',
  },
};

const SOURCE_LABELS: Record<DraftSource, string> = {
  user: '用户输入',
  system: 'AI 补全',
  edited: '用户修改',
};

const INITIAL_FIELDS: Field[] = [
  {
    label: '背景',
    english: 'Premise',
    question: '这个世界从哪里开始？',
    usage: '决定地点、氛围，以及每个角色的出发点。',
    hint: '一个地方，加上一件和现实不一样的事。',
    value: '一座被潮汐重新划分边界的临海城。人们用旧地图交换记忆，用灯塔确认彼此还在同一片世界里。',
    source: 'system',
    required: true,
  },
  {
    label: '时代',
    english: 'Era',
    question: '它在什么年代？',
    usage: '影响用词、器物，以及后面日历的建议。',
    hint: '真实的年代、架空的年代，或者干脆没有年代。',
    value: '近未来的海岸都市。城市没有被摧毁，只是逐渐学会把变化当作日常。',
    source: 'edited',
  },
  {
    label: '地点 / 空间',
    english: 'Places',
    question: '故事会在哪些地方发生？',
    usage: '角色会在它们之间走动，故事也就有了舞台。',
    hint: '3 到 5 个就够，太多会让角色走不过来。',
    value: '港区、潮汐档案馆、沿海高架与一座不再指向陆地的旧灯塔。',
    source: 'system',
  },
  {
    label: '氛围',
    english: 'Mood',
    question: '读起来是什么感觉？',
    usage: '决定叙述的节奏、描写的密度和对白的温度。',
    hint: '天气、声音、节奏，三个词也可以。',
    value: '潮湿、低照度、旧纸张，很多话只说一半，剩下的由潮声说完。',
    source: 'system',
  },
  {
    label: '运行规则',
    english: 'Rules',
    question: '这里和现实有什么不一样？',
    usage: '每条规则贯穿整个世界，角色会一直遵守。',
    hint: '一条规则只写一件事，写「会发生什么」比写「为什么」更好用。',
    value: '潮汐档案不会被真正删除；写下真名的信一定会被收到。',
    source: 'system',
  },
  {
    label: '故事线索',
    english: 'Threads',
    question: '有什么事还没有解开？',
    usage: '角色会围绕它们行动、隐瞒或追问，故事从这里开始走。',
    hint: '只写谜面，不写谜底，让角色去发现。',
    value: '一张不存在于现行地图上的旧海图，正在不同的人手里出现。',
    source: 'system',
  },
];

const INITIAL_CANDIDATES: Candidate[] = [
  { id: 'a', name: '林澈', profile: '潮汐档案馆的夜班修复师。相信被删去的记录仍然会以别的方式回来。', selected: true },
  { id: 'b', name: '伊诺', profile: '沿海高架的维护员，熟悉城市每一处会在雾里改变方向的入口。', selected: false },
  { id: 'c', name: '未命名候选', profile: '与旧灯塔有关的人。身份、目标和与世界规则的联系待补全。', selected: false },
];

const DECODE_POOL = '意识之海世界时点线面光信渡潮界人物';

const pad = (value: number) => String(value).padStart(2, '0');

/** 给入场动效排一个错落的顺序：--i 由样式表的 animation-delay 使用。 */
const rise = (order: number) => ({ '--i': order } as CSSProperties);

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(query.matches);
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);
  return reduced;
}

function useDecodedText(text: string, enabled: boolean) {
  const [shown, setShown] = useState(text);
  useEffect(() => {
    if (!enabled) {
      setShown(text);
      return;
    }
    const chars = Array.from(text);
    let frame = 0;
    const timer = window.setInterval(() => {
      frame += 1;
      if (frame > chars.length * 2 + 5) {
        window.clearInterval(timer);
        setShown(text);
        return;
      }
      setShown(
        chars
          .map((char, index) =>
            char === ' ' || char === '·' || frame > index * 2 + 3
              ? char
              : DECODE_POOL[Math.floor(Math.random() * DECODE_POOL.length)],
          )
          .join(''),
      );
    }, 45);
    return () => window.clearInterval(timer);
  }, [text, enabled]);
  return shown;
}

function SourceTag({ source }: { source: DraftSource }) {
  return (
    <span className={'wf-source is-' + source}>
      <i aria-hidden="true" />
      {SOURCE_LABELS[source]}
    </span>
  );
}

export function CreateWorld({ onCancel }: { onCancel: () => void }) {
  const [mode, setMode] = useState<WorldGenerationMode>('characters-to-world');
  const [seed, setSeed] = useState('两个彼此不愿承认已经认识很久的人，在海边城市寻找一张旧海图。');
  const [draftFields, setDraftFields] = useState<Field[]>(INITIAL_FIELDS);
  const [candidates, setCandidates] = useState<Candidate[]>(INITIAL_CANDIDATES);
  const [section, setSection] = useState<Section>('entry');
  const [activeField, setActiveField] = useState(0);
  const [busy, setBusy] = useState(false);
  const [busyField, setBusyField] = useState<string | null>(null);
  const [busyCandidate, setBusyCandidate] = useState<string | null>(null);
  const [notice, setNotice] = useState('草案尚未确认，不会保存为正式世界。');
  const [clock, setClock] = useState(() => new Date());

  const reducedMotion = usePrefersReducedMotion();
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(
    () => () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
    },
    [],
  );

  function later(callback: () => void, delay: number) {
    timers.current.push(window.setTimeout(callback, delay));
  }

  const isBusy = busy || busyField !== null || busyCandidate !== null;
  const meta = SECTION_META[section];
  const stepIndex = STEP_ORDER.indexOf(section);
  const currentField = draftFields[activeField] ?? draftFields[0];
  const filledCount = draftFields.filter((field) => field.value.trim().length > 0).length;
  const pendingAiCount = draftFields.filter((field) => field.source === 'system').length;
  const selectedCount = candidates.filter((item) => item.selected).length;
  const headline = useDecodedText(meta.name, !reducedMotion);

  function goTo(next: Section) {
    setSection(next);
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  }

  function updateField(index: number, value: string) {
    setDraftFields((current) =>
      current.map((field, position) => (position === index ? { ...field, value, source: 'edited' } : field)),
    );
  }

  function regenerateField(label: string) {
    setBusyField(label);
    setNotice('正在只重生成「' + label + '」，其他区块保持不变。');
    later(() => {
      setBusyField(null);
      setDraftFields((current) =>
        current.map((field) =>
          field.label === label ? { ...field, value: field.value + '（新的候选方向，待确认）', source: 'system' } : field,
        ),
      );
      setNotice('「' + label + '」已更新，仍需要你确认。');
    }, 950);
  }

  function regenerateCandidate(id: string) {
    setBusyCandidate(id);
    setNotice('正在重新生成这一位候选角色。');
    later(() => {
      setBusyCandidate(null);
      setCandidates((current) =>
        current.map((item) =>
          item.id === id
            ? { ...item, profile: item.profile.replace(/（已重新生成）$/, '') + '（已重新生成）' }
            : item,
        ),
      );
      setNotice('候选角色已重新生成，仍然只是候选。');
    }, 950);
  }

  function generate() {
    setBusy(true);
    setNotice('正在根据当前种子生成草案…');
    later(() => {
      setBusy(false);
      setSection('world');
      setNotice('草案已更新。用户内容与 AI 补全仍可逐项编辑。');
    }, 1200);
  }

  function toggleCandidate(candidate: Candidate) {
    setCandidates((current) =>
      current.map((item) => (item.id === candidate.id ? { ...item, selected: !item.selected } : item)),
    );
  }

  function updateCandidate(id: string, patch: Partial<Candidate>) {
    setCandidates((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function removeCandidate(id: string) {
    setCandidates((current) => (current.length <= 1 ? current : current.filter((item) => item.id !== id)));
  }

  function addCandidate() {
    setCandidates((current) => [
      ...current,
      {
        id: 'new-' + String(Date.now()),
        name: '新候选角色',
        profile: '由你继续编辑；与世界规则的联系待确认。',
        selected: false,
      },
    ]);
  }

  const give =
    section === 'entry'
      ? {
          need: ['一个方向', '之后随时可以换'],
          ai: ['按方向决定先生成什么'],
        }
      : section === 'world'
        ? {
            need:
              mode === 'characters-to-world'
                ? ['至少一句背景', '其余五项可以空着']
                : ['可以什么都不写', '从角色推断世界'],
            ai:
              mode === 'characters-to-world'
                ? ['补全空着的项', '提议规则与线索，等你确认']
                : ['从种子角色推断六项设定', '每一项都等你采用或改写'],
          }
        : section === 'characters'
          ? {
              need: ['挑选、编辑或换掉候选', '也可以自己加一位'],
              ai: ['候选角色与他们之间的关系', '不会被自动正式加入'],
            }
          : {
              need: ['你是谁——或者先跳过'],
              ai: ['身份未定时，第一次需要你出场再问你'],
            };

  const dockProgress = (() => {
    if (section === 'entry') {
      return mode === 'characters-to-world' ? '先放角色，再长出世界' : '先写世界，再挑角色';
    }
    if (section === 'world') {
      return '已填 ' + filledCount + ' / 6' + (pendingAiCount > 0 ? ' · ' + pendingAiCount + ' 项 AI 提议待你决定' : '');
    }
    if (section === 'characters') {
      return '已选入 ' + selectedCount + ' 位';
    }
    return '身份留到进入之后';
  })();

  const nextLabel =
    section === 'entry'
      ? '从这里开始'
      : section === 'world'
        ? '下一步：角色'
        : section === 'characters'
          ? '下一步：身份'
          : '确认草案';

  const nextReady = !isBusy && (section !== 'entry' || seed.trim().length > 0);

  function advance() {
    if (section === 'entry') {
      generate();
      return;
    }
    if (section === 'world') {
      goTo('characters');
      return;
    }
    if (section === 'characters') {
      goTo('identity');
      return;
    }
    setNotice('确认入口仅用于展示边界；正式保存流程待共同确认。');
  }

  function retreat() {
    if (section === 'entry') {
      onCancel();
      return;
    }
    goTo(STEP_ORDER[Math.max(0, stepIndex - 1)]);
  }

  return (
    <main className={'world-forge' + (isBusy ? ' is-busy' : '')}>
      <WorldForgeAmbience />

      <header className="wf-top">
        <div className="wf-brand">
          <b>意识之海</b>
          <i>sea of consciousness</i>
        </div>
        <div className="wf-clock">
          <b>{clock.toLocaleTimeString('zh-CN', { hour12: false })}</b>
          <span>
            草案 <em>本地暂存</em>
          </span>
        </div>
        <nav className="wf-rail" aria-label="世界创建步骤">
          {STEP_ORDER.map((key, index) => {
            const state = index === stepIndex ? 'is-current' : index < stepIndex ? 'is-done' : '';
            return (
              <button
                key={key}
                type="button"
                className={state}
                aria-current={index === stepIndex ? 'step' : undefined}
                onClick={() => goTo(key)}
              >
                <span className="nd" aria-hidden="true" />
                <span className="lb">{STEP_RAIL[key]}</span>
                <small>{pad(index + 1)}</small>
              </button>
            );
          })}
          <button type="button" className="wf-leave" onClick={onCancel}>
            返回世界大厅
          </button>
        </nav>
      </header>

      <div className="wf-stage">
        <div className="wf-main">
          <header className="wf-head">
            <span className="wf-head-num" aria-hidden="true">
              {meta.number}
            </span>
            <p className="wf-head-kicker">{meta.kicker}</p>
            <h1 aria-label={meta.name}>{headline}</h1>
            <i className="wf-head-latin">{meta.latin}</i>
          </header>

          <div className={'wf-task' + (section === 'entry' ? '' : ' is-ok')} role="status" aria-live="polite">
            <span className="mark" aria-hidden="true" />
            <div>
              <span className="wf-task-kicker">这一步要做的</span>
              <strong>{meta.task}</strong>
              <small>{section === 'entry' ? meta.taskNote : notice}</small>
            </div>
            <span className="wf-task-state">{meta.state}</span>
            <span className="wf-task-spark" aria-hidden="true" />
            <span className="wf-task-scan" aria-hidden="true" />
          </div>

          <dl className="wf-give">
            <div>
              <dt>你需要提供</dt>
              {give.need.map((line) => (
                <dd key={line}>{line}</dd>
              ))}
            </div>
            <div>
              <dt className="ai">AI 会生成</dt>
              {give.ai.map((line) => (
                <dd key={line}>{line}</dd>
              ))}
            </div>
          </dl>

          <div className="wf-enter" key={section}>
            {section === 'entry' && (
              <>
                <p className="wf-lead wf-rise" style={rise(0)}>
                  从一个起点写下你已经知道的部分，其余内容可以让 AI 提出候选，之后仍由你决定。
                </p>

                <div className="wf-dirs wf-rise" style={rise(1)} role="radiogroup" aria-label="生成方向">
                  <div
                    role="radio"
                    tabIndex={0}
                    aria-checked={mode === 'world-to-characters'}
                    className={'wf-dir' + (mode === 'world-to-characters' ? ' is-selected' : '')}
                    onClick={() => setMode('world-to-characters')}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setMode('world-to-characters');
                      }
                    }}
                  >
                    <div className="wf-dir-head">
                      <span>No-A</span>
                      <b>{mode === 'world-to-characters' ? '已选择' : '世界先'}</b>
                    </div>
                    <DirectionPlot direction="world" />
                    <p className="wf-dir-seq">
                      <b>先写世界</b>
                      <span>角色随后出现</span>
                    </p>
                    <h2>
                      世界生成角色
                      <i>World first, then its people</i>
                    </h2>
                    <p className="wf-dir-copy">
                      你描述一个地方、一个时代、几条规则。AI 提出住在这里的角色，由你挑选、改写或换掉。
                    </p>
                    <dl className="wf-dir-io">
                      <div>
                        <dt>你提供</dt>
                        <dd>
                          一句背景
                          <small>其余内容可留空</small>
                        </dd>
                      </div>
                      <div>
                        <dt className="ai">AI 生成</dt>
                        <dd>
                          世界补全
                          <small>候选角色与关系</small>
                        </dd>
                      </div>
                    </dl>
                    <span className="wf-dir-pick" aria-hidden="true" />
                  </div>

                  <div
                    role="radio"
                    tabIndex={0}
                    aria-checked={mode === 'characters-to-world'}
                    className={'wf-dir' + (mode === 'characters-to-world' ? ' is-selected' : '')}
                    onClick={() => setMode('characters-to-world')}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setMode('characters-to-world');
                      }
                    }}
                  >
                    <div className="wf-dir-head">
                      <span>No-B</span>
                      <b>{mode === 'characters-to-world' ? '已选择' : '角色先'}</b>
                    </div>
                    <DirectionPlot direction="people" />
                    <p className="wf-dir-seq">
                      <b>先放入角色</b>
                      <span>世界从关系里展开</span>
                    </p>
                    <h2>
                      角色生成世界
                      <i>People first, the world grows between them</i>
                    </h2>
                    <p className="wf-dir-copy">
                      你放进一位或几位角色作为种子。他们的身份、心事和彼此的牵连，决定世界的地点、规则和线索。
                    </p>
                    <dl className="wf-dir-io">
                      <div>
                        <dt>你提供</dt>
                        <dd>
                          一位或几位角色
                          <small>只写姓名也能继续</small>
                        </dd>
                      </div>
                      <div>
                        <dt className="ai">AI 生成</dt>
                        <dd>
                          从角色推断的世界
                          <small>补全角色资料</small>
                        </dd>
                      </div>
                    </dl>
                    <span className="wf-dir-pick" aria-hidden="true" />
                  </div>
                </div>

                <div className="wf-seed wf-rise" style={rise(2)}>
                  <label htmlFor="wf-seed-input">世界种子 / 角色种子</label>
                  <small>可以只写一点，未知内容交给 AI 提出候选。</small>
                  <textarea
                    id="wf-seed-input"
                    rows={4}
                    value={seed}
                    onChange={(event) => setSeed(event.target.value)}
                    placeholder="例如：雨季的渡口，人们把说不出口的话折成纸鹤，寄往对岸。"
                  />
                  <div className="wf-seed-actions">
                    <button
                      className={'wf-ai' + (busy ? ' is-busy' : '')}
                      type="button"
                      onClick={generate}
                      disabled={busy}
                    >
                      {busy ? '正在想…' : 'AI 根据当前种子生成草案'}
                    </button>
                    <small>确认前不会保存正式世界。</small>
                  </div>
                </div>

                <p className="wf-footnote wf-rise" style={rise(3)}>
                  两个方向最终都会得到完整的世界与角色，只是谁先、什么由 AI 补全不同。
                </p>
              </>
            )}

            {section === 'world' && (
              <>
                <p className="wf-lead wf-rise" style={rise(0)}>
                  世界设定是后续 AI 生成时使用的<strong>共享世界背景</strong>。角色私有的记忆、世界书和知识库不会自动写入这里。
                </p>

                <div className="wf-wgrid wf-rise" style={rise(1)}>
                  <nav className="wf-fnav" role="tablist" aria-label="设定项">
                    {draftFields.map((field, index) => {
                      const filled = field.value.trim().length > 0;
                      const stateClass = !filled
                        ? field.required
                          ? 'st is-required'
                          : 'st'
                        : field.source === 'system'
                          ? 'st is-ai'
                          : 'st is-filled';
                      const stateText = !filled
                        ? field.required
                          ? '必填'
                          : '可空'
                        : field.source === 'system'
                          ? 'AI'
                          : '已填';
                      return (
                        <button
                          key={field.label}
                          type="button"
                          role="tab"
                          id={'wf-field-tab-' + index}
                          aria-controls="wf-field-panel"
                          aria-selected={index === activeField}
                          className={index === activeField ? 'is-active' : ''}
                          onClick={() => setActiveField(index)}
                        >
                          <span className="fi">{pad(index + 1)}</span>
                          <span className="fn">{field.label}</span>
                          <span className={stateClass}>{stateText}</span>
                        </button>
                      );
                    })}
                  </nav>

                  <div
                    className={'wf-ed' + (busyField === currentField.label ? ' is-generating' : '')}
                    role="tabpanel"
                    id="wf-field-panel"
                    aria-labelledby={'wf-field-tab-' + activeField}
                  >
                    <span className="wf-scanwrap" aria-hidden="true" />
                    <div className="wf-ed-head">
                      <span className="wf-ed-no">
                        <span>
                          {pad(activeField + 1)} / {pad(draftFields.length)}
                        </span>
                        {currentField.label}
                        <i>{currentField.english}</i>
                      </span>
                      <span className="wf-ed-tags">
                        {currentField.required ? (
                          <span className="wf-tag wf-tag-req">必填</span>
                        ) : (
                          <span className="wf-tag wf-tag-opt">可留空</span>
                        )}
                        {currentField.required && <span className="wf-tag wf-tag-run">影响世界运行</span>}
                        <SourceTag source={currentField.source} />
                      </span>
                    </div>

                    <h2 className="wf-q">{currentField.question}</h2>
                    <p className="wf-use">
                      <b>AI 会用它</b>
                      {currentField.usage}
                    </p>

                    <label className="wf-visually-hidden" htmlFor="wf-field-input">
                      {currentField.label}
                    </label>
                    <textarea
                      id="wf-field-input"
                      className={'wf-big' + (currentField.required ? ' is-required' : '')}
                      rows={5}
                      value={currentField.value}
                      placeholder={currentField.hint}
                      onChange={(event) => updateField(activeField, event.target.value)}
                    />

                    <div className="wf-field-act">
                      <small>{currentField.hint}</small>
                      <button
                        type="button"
                        className={'wf-ai' + (busyField ? ' is-busy' : '')}
                        onClick={() => regenerateField(currentField.label)}
                        disabled={busyField !== null}
                      >
                        {busyField === currentField.label ? '正在生成…' : 'AI 提议 / 换一个'}
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}

            {section === 'characters' && (
              <>
                <p className="wf-lead wf-rise" style={rise(0)}>
                  这些角色只是<strong>候选</strong>，不会自动正式加入世界。你可以选择、编辑、删除或单独重新生成。
                </p>
                <p className="wf-micro wf-rise" style={rise(1)}>
                  <span>
                    候选 <em>{candidates.length}</em> 位
                  </span>
                  <span>
                    已选入 <em>{selectedCount}</em> 位
                  </span>
                  <span>重新生成不会覆盖其他卡片</span>
                </p>

                <div className="wf-cards wf-rise" style={rise(2)}>
                  {candidates.map((candidate, index) => {
                    const initial = Array.from(candidate.name.trim())[0] ?? '未';
                    return (
                      <article
                        key={candidate.id}
                        className={
                          'wf-card' +
                          (candidate.selected ? ' is-selected' : '') +
                          (busyCandidate === candidate.id ? ' is-generating' : '')
                        }
                      >
                        <header className="wf-card-head">
                          <span>{pad(index + 1)}</span>
                          <b>{candidate.selected ? '已选入' : '候选角色'}</b>
                          <SourceTag source="system" />
                        </header>

                        <div className="wf-card-av" aria-hidden="true">
                          <span className="hatch" />
                          <span className="glyph">{initial}</span>
                          <span className="ticks" />
                          <span className="bar" />
                        </div>

                        <label className="wf-visually-hidden" htmlFor={'wf-name-' + candidate.id}>
                          候选角色姓名
                        </label>
                        <input
                          id={'wf-name-' + candidate.id}
                          className="wf-card-name"
                          value={candidate.name}
                          placeholder="角色名"
                          onChange={(event) => updateCandidate(candidate.id, { name: event.target.value })}
                        />
                        <p className="wf-card-role">{candidate.selected ? '已进入这个世界' : '尚在候选区'}</p>

                        <label className="wf-visually-hidden" htmlFor={'wf-profile-' + candidate.id}>
                          候选角色资料
                        </label>
                        <textarea
                          id={'wf-profile-' + candidate.id}
                          className="wf-card-text"
                          rows={4}
                          value={candidate.profile}
                          placeholder="这位角色是谁？"
                          onChange={(event) => updateCandidate(candidate.id, { profile: event.target.value })}
                        />

                        <footer className="wf-card-act">
                          <button type="button" onClick={() => regenerateCandidate(candidate.id)}>
                            重新生成
                          </button>
                          <button
                            type="button"
                            className="is-danger"
                            onClick={() => removeCandidate(candidate.id)}
                            disabled={candidates.length <= 1}
                          >
                            删除
                          </button>
                        </footer>

                        <button
                          type="button"
                          className="wf-card-pick"
                          aria-pressed={candidate.selected}
                          onClick={() => toggleCandidate(candidate)}
                        >
                          {candidate.selected ? '取消选入' : '选入这个世界'}
                        </button>
                      </article>
                    );
                  })}
                </div>

                <button type="button" className="wf-add wf-rise" style={rise(3)} onClick={addCandidate}>
                  添加一个候选角色
                </button>
              </>
            )}

            {section === 'identity' && (
              <>
                <p className="wf-lead wf-rise" style={rise(0)}>
                  你在世界里的身份可以最后再定：先保持默认，进入世界后再补上；也可以在确认草案之前写清楚。
                </p>

                <div className="wf-identity wf-rise" style={rise(1)}>
                  <span className="wf-identity-mark" aria-hidden="true" />
                  <div>
                    <h2>
                      我的身份
                      <i>Who You Are</i>
                    </h2>
                    <p>你可以是谁，这个世界就会以什么方式先看向你。身份留空时，第一次需要你出场的地方会再问你一次。</p>
                    <div className="wf-identity-act">
                      <button
                        type="button"
                        className="wf-btn wf-btn-line"
                        onClick={() => setNotice('身份填写位置仍待共同确认，这里只保留入口，不写入正式数据。')}
                      >
                        保留为待确认
                      </button>
                    </div>
                  </div>
                </div>

                <div className="wf-note wf-rise" style={rise(2)}>
                  <b>尚未锁定</b>
                  <p>身份到底在确认前填写，还是进入世界后填写，仍然待共同确认。这里只表达产品边界。</p>
                  <p>进入世界之后，世界背景、规则、时间和视觉设定都还能继续修改。</p>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <footer className="wf-dock">
        <div className="wf-dock-status">
          <i aria-hidden="true" />
          <span>{dockProgress}</span>
        </div>
        <div className="wf-dock-row">
          <button type="button" className="wf-back" onClick={retreat}>
            {section === 'entry' ? '返回世界大厅' : '上一步'}
          </button>
          <button
            type="button"
            className={'wf-next' + (nextReady ? ' is-ready' : '')}
            onClick={advance}
            disabled={isBusy}
          >
            {isBusy ? '正在生成…' : nextLabel}
          </button>
        </div>
      </footer>

      <div className="wf-marquee" aria-hidden="true">
        <div>
          <span>意识之海</span>
          <span>意识之海</span>
          <span>意识之海</span>
          <span>意识之海</span>
        </div>
      </div>
    </main>
  );
}
