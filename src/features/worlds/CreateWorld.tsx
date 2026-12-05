import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { WorldGenerationMode } from './worldGeneration';
import {
  SECTION_META,
  briefFor,
  type CharacterDraft,
  type FieldKey,
  type SectionKey,
} from './worldCreationContent';
import { deriveCandidates } from './worldDerive';
import { worldNow, yearLength } from './worldCalendar';
import type { Draft, Patch, ResultTab } from './worldDraft';
import { buildResult, createDraft, filledCount, stepKeys } from './worldDraft';
import { WorldMapPanel, type MapModel } from './worldVisuals';
import { WorldSection } from './worldSection';
import { SelfSection, TimeSection } from './worldTimeSelf';
import { CastSection, SeedsSection } from './characterSections';
import { ResultSection } from './resultSection';
import { DirectionPlot, WorldForgeAmbience } from './createWorldAtmosphere';
import '../../styles/world-creation.css';

const DECODE_POOL = '意识之海世界时点线面光信渡潮界人物';

const pad = (value: number) => String(value).padStart(2, '0');

const rise = (order: number) => ({ '--i': order } as CSSProperties);

const GENERATION_STEPS: [string, ResultTab[]][] = [
  ['整理你的输入', []],
  ['补全世界设定与地点', ['world']],
  ['排定日历与时间流速', ['time']],
  ['写入角色与他们的关系', ['cast', 'rel', 'self']],
  ['检查设定之间的冲突', ['cf', 'ov']],
];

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

export function CreateWorld({ onCancel }: { onCancel: () => void }) {
  const [draft, setDraft] = useState<Draft>(createDraft);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('草案尚未确认，不会保存为正式世界。');
  const [now, setNow] = useState(() => new Date());

  const reducedMotion = usePrefersReducedMotion();
  const timers = useRef<number[]>([]);
  const originRef = useRef<number>(0);

  if (originRef.current === 0) {
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    originRef.current = midnight.getTime();
  }

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(
    () => () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
    },
    [],
  );

  const patch: Patch = (updater) => setDraft((current) => updater(current));

  function later(callback: () => void, delay: number) {
    timers.current.push(window.setTimeout(callback, delay));
  }

  const flow = useMemo(() => stepKeys(draft.mode), [draft.mode]);
  const section: SectionKey = draft.step < 0 ? 'entry' : flow[draft.step];
  const railKeys: SectionKey[] = ['entry', ...flow];
  const stepIndex = draft.step < 0 ? 0 : draft.step + 1;
  const meta = SECTION_META[section];
  const brief = briefFor(section, draft.mode);
  const clock = worldNow(draft.calendar, originRef.current, now.getTime());
  const headline = useDecodedText(meta.name, !reducedMotion);

  /* ── 世界图模型 ── */

  const mapModel: MapModel = useMemo(() => {
    const characters: { id: string; name: string }[] =
      draft.mode === 'world-to-characters'
        ? draft.selected
            .map((id) => draft.candidates.find((item) => item.id === id))
            .filter((item): item is CharacterDraft => Boolean(item))
            .map((item) => ({ id: item.id, name: item.name }))
        : draft.seeds.filter((item) => item.name.trim()).map((item) => ({ id: item.id, name: item.name }));

    const edges: [string, string][] = [];
    if (draft.mode === 'world-to-characters') {
      for (const character of draft.candidates) {
        if (!draft.selected.includes(character.id)) continue;
        for (const relation of character.relations) {
          if (draft.selected.includes(relation.to)) edges.push([character.id, relation.to]);
        }
      }
    } else {
      for (const item of draft.seeds) {
        for (const relation of item.relations) {
          if (relation.to) edges.push([item.id, relation.to]);
        }
      }
    }
    if (edges.length === 0) {
      for (let index = 1; index < characters.length; index += 1) {
        edges.push([characters[index - 1].id, characters[index].id]);
      }
    }

    const yearDays = Math.max(1, yearLength(draft.calendar, clock.year));
    return {
      phase: section,
      background: draft.text.bg.trim().length > 0,
      places: draft.lists.place.map((item) => item.text),
      guides: draft.lists.guide.map((item) => item.text),
      characters,
      edges,
      self: draft.identity.mode !== 'later',
      timeline: draft.step >= flow.indexOf('time') || draft.calendar.mode === 'sync',
      clockRatio: Math.min(1, Math.max(0, ((clock.abs % yearDays) + clock.day) / yearDays)),
    };
  }, [draft, section, flow, clock.abs, clock.day, clock.year]);

  /* ── 生成过程 ── */

  useEffect(() => {
    if (section !== 'result') return;
    if (draft.result) return;
    const initial = buildResult(draft, draft.calendar);
    setDraft((current) => ({ ...current, result: { ...initial, view: 'generating' } }));
    const gap = reducedMotion ? 0 : 380;
    GENERATION_STEPS.forEach(([label, ready], index) => {
      later(() => {
        setDraft((current) => {
          if (!current.result) return current;
          const merged = Array.from(new Set([...current.result.ready, ...ready]));
          return {
            ...current,
            result: {
              ...current.result,
              progress: Math.round(((index + 1) / GENERATION_STEPS.length) * 100),
              log: [...current.result.log, label],
              ready: merged,
              view: index === GENERATION_STEPS.length - 1 ? 'preview' : current.result.view,
            },
          };
        });
      }, gap * index + (reducedMotion ? 0 : 260));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section]);

  /* 角色先时，进入世界步骤就按种子自动提出候选 */
  useEffect(() => {
    if (section !== 'world') return;
    if (draft.mode !== 'characters-to-world') return;
    if (draft.autoProposedWorld) return;
    setDraft((current) => {
      const proposals = { ...current.proposals };
      if (!current.text.bg.trim()) proposals.bg = 0;
      if (!current.text.era.trim()) proposals.era = 0;
      if (current.lists.guide.length === 0) proposals.guide = 0;
      if (current.lists.place.length === 0) proposals.place = 0;
      return { ...current, autoProposedWorld: true, proposals };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, draft.mode, draft.autoProposedWorld]);

  /* 候选角色按当前草案推出，草案变了就重新推 */
  useEffect(() => {
    if (section !== 'cast') return;
    if (draft.candidates.length > 0) return;
    const derived = deriveCandidates(draft);
    setDraft((current) => ({
      ...current,
      candidates: derived,
      selected: derived.slice(0, 3).map((item) => item.id),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, draft]);

  /* ── 导航 ── */

  const totalSteps = flow.length;

  function goStep(index: number) {
    patch((current) => ({ ...current, step: index, reach: Math.max(current.reach, index) }));
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  }

  function changeMode(mode: WorldGenerationMode) {
    patch((current) => ({
      ...current,
      mode,
      step: -1,
      reach: 0,
      candidates: [],
      selected: [],
      proposals: {},
      autoProposedWorld: false,
      result: null,
    }));
    setNotice('生成方向已切换，后续步骤与生成内容都会随之调整。');
  }

  const canLeaveCast = draft.mode !== 'world-to-characters' || draft.selected.length > 0;
  const canLeaveSeeds = draft.mode !== 'characters-to-world' || draft.seeds.some((item) => item.name.trim());

  const nextLabel = (() => {
    if (draft.step < 0) return '从这里开始';
    if (draft.step >= totalSteps - 1) return '接受并进入世界';
    const next = flow[draft.step + 1];
    return `下一步：${SECTION_META[next].rail}`;
  })();

  const nextDisabled =
    busy ||
    (section === 'cast' && !canLeaveCast) ||
    (section === 'seeds' && !canLeaveSeeds) ||
    (section === 'result' && draft.result?.view === 'generating');

  function advance() {
    if (draft.step < 0) {
      goStep(0);
      return;
    }
    if (draft.step >= totalSteps - 1) {
      setNotice('正式保存流程仍待共同确认；这里只到预览为止。');
      return;
    }
    goStep(draft.step + 1);
  }

  function retreat() {
    if (draft.step < 0) {
      onCancel();
      return;
    }
    goStep(Math.max(-1, draft.step - 1));
  }

  function regenerateField(key: FieldKey) {
    setBusy(true);
    setNotice('正在根据已有设定提出新的候选，其他内容保持不变。');
    later(() => {
      setBusy(false);
      setNotice('新的候选已经放进取景框，采用后才会写入世界。');
      patch((current) => ({
        ...current,
        proposals: {
          ...current.proposals,
          [key]: current.proposals[key] === undefined ? 0 : (current.proposals[key] as number) + 1,
        },
      }));
    }, 900);
  }

  const dockStatus = (() => {
    if (section === 'entry') {
      return draft.mode === 'characters-to-world' ? '先放角色，再长出世界' : '先写世界，再挑角色';
    }
    if (section === 'world') {
      const filled = filledCount(draft);
      const proposals = Object.values(draft.proposals).filter((value) => value !== undefined).length;
      return `已填 ${filled} / 6${proposals > 0 ? ` · ${proposals} 项提议待你决定` : ''}`;
    }
    if (section === 'time') {
      return draft.calendar.mode === 'sync' ? '与现实同步' : `${draft.calendar.era} | 流速 ×${draft.calendar.speed}`;
    }
    if (section === 'cast') return `已选入 ${draft.selected.length} 位`;
    if (section === 'seeds') return `${draft.seeds.filter((item) => item.name.trim()).length} 位种子角色`;
    if (section === 'self') return draft.identity.mode === 'later' ? '身份留到进入之后' : '身份已设定';
    return draft.result?.view === 'generating' ? '生成中…' : '全部已确认';
  })();

  const sectionBody = (() => {
    switch (section) {
      case 'world':
        return <WorldSection draft={draft} patch={patch} busy={busy} onRegenerate={regenerateField} />;
      case 'time':
        return <TimeSection draft={draft} patch={patch} clock={clock} now={now} />;
      case 'cast':
        return <CastSection draft={draft} patch={patch} />;
      case 'seeds':
        return <SeedsSection draft={draft} patch={patch} />;
      case 'self':
        return <SelfSection draft={draft} patch={patch} />;
      case 'result':
        return <ResultSection draft={draft} patch={patch} />;
      default:
        return renderEntry();
    }
  })();

  function renderEntry() {
    return (
      <>
        <p className="wf-lead wf-rise" style={rise(0)}>
          从一个起点写下你已经知道的部分，其余内容可以让 AI 提出候选，之后仍由你决定。
        </p>

        <div className="wf-dirs wf-rise" style={rise(1)} role="radiogroup" aria-label="生成方向">
          <div
            role="radio"
            tabIndex={0}
            aria-checked={draft.mode === 'world-to-characters'}
            className={'wf-dir' + (draft.mode === 'world-to-characters' ? ' is-selected' : '')}
            onClick={() => changeMode('world-to-characters')}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                changeMode('world-to-characters');
              }
            }}
          >
            <div className="wf-dir-head">
              <span>No-A</span>
              <b>{draft.mode === 'world-to-characters' ? '已选择' : '世界先'}</b>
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
            aria-checked={draft.mode === 'characters-to-world'}
            className={'wf-dir' + (draft.mode === 'characters-to-world' ? ' is-selected' : '')}
            onClick={() => changeMode('characters-to-world')}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                changeMode('characters-to-world');
              }
            }}
          >
            <div className="wf-dir-head">
              <span>No-B</span>
              <b>{draft.mode === 'characters-to-world' ? '已选择' : '角色先'}</b>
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
          <div className="wf-seed-head">
            <label htmlFor="wf-seed-input">一句话起点</label>
            <span className="wf-tag wf-tag-opt">选填</span>
          </div>
          <small>
            这是生成时的第一条线索：AI 会把它和你选的
            {draft.mode === 'world-to-characters' ? '「世界生成角色」' : '「角色生成世界」'}
            一起作为输入。留空也能继续，那样 AI 只按方向决定第一步，不替你编具体设定。
          </small>
          <textarea
            id="wf-seed-input"
            rows={4}
            value={draft.seed}
            onChange={(event) => patch((current) => ({ ...current, seed: event.target.value }))}
            placeholder="一句话就够：一个地方，加上一件和现实不一样的事。"
          />
          <div className="wf-seed-actions">
            <button type="button" className="wf-ai" onClick={advance} disabled={busy}>
              {draft.seed.trim() ? '用这句话开始生成草案' : '不用种子，直接开始'}
            </button>
            <small>确认前不会保存正式世界。</small>
          </div>
        </div>

        <p className="wf-footnote wf-rise" style={rise(3)}>
          两个方向最终都会得到完整的世界与角色，只是谁先、什么由 AI 补全不同。
        </p>
      </>
    );
  }

  return (
    <main className={'world-forge' + (busy ? ' is-busy' : '')}>
      <WorldForgeAmbience />

      <header className="wf-top">
        <div className="wf-brand">
          <b>意识之海</b>
          <i>sea of consciousness</i>
        </div>
        <div className="wf-clock">
          <b>{now.toLocaleTimeString('zh-CN', { hour12: false })}</b>
          <span>
            草案 <em>本地暂存</em>
          </span>
        </div>
        <nav className="wf-rail" aria-label="世界创建步骤">
          {railKeys.map((key, index) => {
            const current = index === stepIndex;
            const reachable = index <= 1 || draft.reach >= index - 1;
            return (
              <button
                key={key}
                type="button"
                className={current ? 'is-current' : index < stepIndex ? 'is-done' : ''}
                aria-current={current ? 'step' : undefined}
                disabled={!reachable}
                onClick={() => goStep(index - 1)}
              >
                <span className="nd" aria-hidden="true" />
                <span className="lb">{SECTION_META[key].rail}</span>
                <small>{pad(index)}</small>
              </button>
            );
          })}
          <button type="button" className="wf-leave" onClick={onCancel}>
            返回世界大厅
          </button>
        </nav>
      </header>

      <div className="wf-stage">
        <aside className="wf-aside">
          <WorldMapPanel model={mapModel} />
        </aside>

        <div className="wf-main">
          <header className="wf-head">
            <span className="wf-head-num" aria-hidden="true">
              {pad(stepIndex)}
            </span>
            <p className="wf-head-kicker">
              {draft.step < 0 ? '开始之前' : `第 ${pad(draft.step + 1)} 步，共 ${pad(totalSteps)} 步`}
            </p>
            <h1 aria-label={meta.name}>{headline}</h1>
            <i className="wf-head-latin">{meta.latin}</i>
          </header>

          <div className={'wf-task' + (section === 'entry' ? '' : ' is-ok')} role="status" aria-live="polite">
            <span className="mark" aria-hidden="true" />
            <div>
              <span className="wf-task-kicker">这一步要做的</span>
              <strong>{brief.task}</strong>
              <small>{section === 'entry' ? brief.note : notice}</small>
            </div>
            <span className="wf-task-state">{brief.state}</span>
            <span className="wf-task-spark" aria-hidden="true" />
            <span className="wf-task-scan" aria-hidden="true" />
          </div>

          <dl className="wf-give">
            <div>
              <dt>你需要提供</dt>
              {brief.need.map((line) => (
                <dd key={line}>{line}</dd>
              ))}
            </div>
            <div>
              <dt className="ai">AI 会生成</dt>
              {brief.ai.map((line) => (
                <dd key={line}>{line}</dd>
              ))}
            </div>
          </dl>

          <div className="wf-enter" key={section}>
            {sectionBody}
          </div>
        </div>
      </div>

      <footer className="wf-dock">
        <div className="wf-dock-status">
          <i aria-hidden="true" />
          <span>{dockStatus}</span>
        </div>
        <div className="wf-dock-row">
          <button type="button" className="wf-back" onClick={retreat}>
            {draft.step <= 0 ? '返回世界大厅' : '上一步'}
          </button>
          <button
            type="button"
            className={'wf-next' + (nextDisabled ? '' : ' is-ready')}
            onClick={advance}
            disabled={nextDisabled}
          >
            {nextLabel}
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
