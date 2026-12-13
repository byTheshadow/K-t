import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import type { WorldGenerationMode } from './worldGeneration';
import {
  SECTION_META,
  briefFor,
  type CharacterDraft,
  type SectionKey,
} from './worldCreationContent';
import { deriveCandidates } from './worldDerive';
import { formatEraYear, worldNow, yearLength } from './worldCalendar';
import type { Draft, Patch } from './worldDraft';
import { buildResult, createDraft, filledCount, stepKeys } from './worldDraft';
import { WorldMapPanel, type MapModel } from './worldVisuals';
import { WorldSection, type WorldApiState } from './worldSection';
import { SelfSection, TimeSection } from './worldTimeSelf';
import { CastSection, SeedsSection } from './characterSections';
import { ResultSection } from './resultSection';
import { DirectionPlot, WorldForgeAmbience } from './createWorldAtmosphere';
import { generateWorldFromCharacters, toDraftLoreEntries } from '../../services/ai/worldGenerator';
import { persistCreatedWorld } from './persistCreatedWorld';
import '../../styles/world-creation.css';

const DECODE_POOL = '意识之海世界时界序构象人物';

const pad = (value: number) => String(value).padStart(2, '0');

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

function seedsSignature(seeds: CharacterDraft[], hint: string): string {
  return JSON.stringify({
    hint: hint.trim(),
    seeds: seeds.map((item) => ({
      name: item.name.trim(),
      appearance: item.appearance.trim(),
      background: item.background.trim(),
      notes: item.notes.trim(),
      relations: item.relations,
    })),
  });
}

export function CreateWorld({ onCancel }: { onCancel: () => void }) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Draft>(createDraft);
  const [notice, setNotice] = useState('草案尚未确认。最后一步将写入本地并进入世界。');
  const [saving, setSaving] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [apiState, setApiState] = useState<WorldApiState>({
    status: 'idle',
    error: '',
    endpointInfo: '',
  });

  const reducedMotion = usePrefersReducedMotion();
  const originRef = useRef<number>(0);
  const abortRef = useRef<AbortController | null>(null);
  const lastApiSigRef = useRef<string>('');
  const portraitUrlsRef = useRef<Set<string>>(new Set());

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
      abortRef.current?.abort();
      portraitUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      portraitUrlsRef.current.clear();
    },
    [],
  );

  const patch: Patch = (updater) => setDraft((current) => updater(current));

  function handleReplacePortrait(previousUrl: string, nextUrl: string) {
    if (previousUrl && portraitUrlsRef.current.has(previousUrl)) {
      URL.revokeObjectURL(previousUrl);
      portraitUrlsRef.current.delete(previousUrl);
    }
    if (nextUrl) {
      portraitUrlsRef.current.add(nextUrl);
    }
  }

  const flow = useMemo(() => stepKeys(draft.mode), [draft.mode]);
  const section: SectionKey = draft.step < 0 ? 'entry' : flow[draft.step];
  const railKeys: SectionKey[] = ['entry', ...flow];
  const stepIndex = draft.step < 0 ? 0 : draft.step + 1;
  const meta = SECTION_META[section];
  const brief = briefFor(section, draft.mode);
  const clock = worldNow(draft.calendar, originRef.current, now.getTime());
  const headline = useDecodedText(meta.name, !reducedMotion);
  const busy = apiState.status === 'loading' || saving;

  /* ── 左侧实时构图模型 ── */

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
    const loreCount = draft.lore.filter((entry) => entry.content.trim().length > 0).length;
    return {
      phase: section,
      depth: stepIndex,
      worldName: draft.worldName,
      excerpt: draft.text.bg.replace(/\s+/g, ' ').trim().slice(0, 28),
      eraLabel: draft.calendar.era.trim() || draft.text.era.trim(),
      background: draft.text.bg.trim().length > 0,
      places: draft.lists.place.map((item) => item.text),
      loreCount,
      characters,
      edges,
      self: draft.identity.mode !== 'later',
      timeline: draft.step >= flow.indexOf('time') && flow.indexOf('time') >= 0,
      clockRatio: Math.min(1, Math.max(0, ((clock.abs % yearDays) + clock.day) / yearDays)),
    };
  }, [draft, section, flow, clock.abs, clock.day, clock.year]);

  /* ── 进入结果步骤时刷新草案预览（始终反映最新编辑） ── */

  useEffect(() => {
    if (section !== 'result') return;
    setDraft((current) => {
      const nextResult = buildResult(current, current.calendar);
      return {
        ...current,
        result: current.result ? { ...nextResult, tab: current.result.tab } : nextResult,
      };
    });
  }, [section]);

  /* ── 世界先方向进入候选步骤时推出本地候选草稿 ── */

  useEffect(() => {
    if (section !== 'cast') return;
    if (draft.candidates.length > 0) return;
    const derived = deriveCandidates(draft);
    setDraft((current) => ({
      ...current,
      candidates: derived,
      selected: derived.slice(0, 2).map((item) => item.id),
    }));
  }, [section, draft]);

  /* ── 角色生成世界：真实调用设置中的 AI Endpoint ── */

  async function triggerApiWorldGeneration(snapshot?: { seeds: CharacterDraft[]; seed: string }) {
    const activeSeeds = snapshot?.seeds ?? draft.seeds;
    const activeHint = snapshot?.seed ?? draft.seed;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setApiState({ status: 'loading', error: '', endpointInfo: '' });
    setNotice('正在调用 API 创造世界…');

    try {
      const generated = await generateWorldFromCharacters({
        seeds: activeSeeds,
        premiseHint: activeHint,
        signal: controller.signal,
      });

      if (controller.signal.aborted) return;

      lastApiSigRef.current = seedsSignature(activeSeeds, activeHint);
      const stamp = Date.now();

      setDraft((current) => ({
        ...current,
        worldName: generated.worldName || current.worldName,
        text: {
          bg: generated.background,
          era: generated.era,
        },
        lists: {
          place: generated.places.map((text, idx) => ({
            id: `place-ai-${stamp}-${idx}`,
            text,
            ai: true,
          })),
        },
        lore: toDraftLoreEntries(generated.lore),
        source: {
          bg: 'system',
          guide: generated.lore.length > 0 ? 'system' : 'user',
          era: generated.era ? 'system' : 'user',
          place: generated.places.length > 0 ? 'system' : 'user',
        },
      }));

      setApiState({
        status: 'success',
        error: '',
        endpointInfo: `${generated.endpointLabel} · ${generated.modelId}`,
      });
      setNotice('API 已生成世界草案，你可以直接二次修改任意设定。');
    } catch (error) {
      if (controller.signal.aborted) {
        setApiState({ status: 'idle', error: '', endpointInfo: '' });
        setNotice('已取消本次 API 调用，你可以重新调用或先手动编辑。');
        return;
      }
      const message = error instanceof Error ? error.message : 'API 调用失败，请检查设置后重试。';
      setApiState({ status: 'error', error: message, endpointInfo: '' });
      setNotice(message);
    }
  }

  function cancelApiCall() {
    abortRef.current?.abort();
    abortRef.current = null;
  }

  /* ── 导航控制 ── */

  const totalSteps = flow.length;

  function goStep(index: number) {
    patch((current) => ({ ...current, step: index, reach: Math.max(current.reach, index) }));
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  }

  function changeMode(mode: WorldGenerationMode) {
    abortRef.current?.abort();
    lastApiSigRef.current = '';
    setApiState({ status: 'idle', error: '', endpointInfo: '' });
    patch((current) => ({
      ...current,
      mode,
      step: -1,
      reach: 0,
      candidates: [],
      selected: [],
      result: null,
    }));
    setNotice('创造方向已切换，步骤顺序与生成方式将同步更新。');
  }

  const canLeaveWorld = draft.mode !== 'world-to-characters' || draft.text.bg.trim().length > 0;
  const canLeaveCast = draft.mode !== 'world-to-characters' || draft.selected.length > 0;
  const canLeaveSeeds = draft.mode !== 'characters-to-world' || draft.seeds.some((item) => item.name.trim());

  const nextLabel = (() => {
    if (draft.step < 0) return '按此方向开始';
    if (draft.step >= totalSteps - 1) return saving ? '正在写入…' : '写入并进入世界';
    if (draft.mode === 'characters-to-world' && section === 'seeds') {
      const currentSig = seedsSignature(draft.seeds, draft.seed);
      return currentSig !== lastApiSigRef.current || !draft.text.bg.trim()
        ? '调用 API 创造世界'
        : `下一步：${SECTION_META.world.rail}`;
    }
    const next = flow[draft.step + 1];
    return `下一步：${SECTION_META[next].rail}`;
  })();

  const nextDisabled =
    busy ||
    (section === 'world' && !canLeaveWorld) ||
    (section === 'cast' && !canLeaveCast) ||
    (section === 'seeds' && !canLeaveSeeds);

  function advance() {
    if (draft.step < 0) {
      goStep(0);
      return;
    }
    if (draft.step >= totalSteps - 1) {
      if (saving) return;
      setSaving(true);
      setNotice('正在把草案写入本地世界…');
      void persistCreatedWorld(draft)
        .then((world) => {
          navigate(`/world/${world.id}`);
        })
        .catch((error: unknown) => {
          setSaving(false);
          setNotice(error instanceof Error ? error.message : '写入失败，世界没有保存。');
        });
      return;
    }

    if (draft.mode === 'characters-to-world' && section === 'seeds') {
      const currentSig = seedsSignature(draft.seeds, draft.seed);
      const shouldCallApi = currentSig !== lastApiSigRef.current || !draft.text.bg.trim();
      goStep(draft.step + 1);
      if (shouldCallApi) {
        void triggerApiWorldGeneration({ seeds: draft.seeds, seed: draft.seed });
      }
      return;
    }

    goStep(draft.step + 1);
  }

  function retreat() {
    if (saving) return;
    if (apiState.status === 'loading') {
      cancelApiCall();
    }
    if (draft.step < 0) {
      onCancel();
      return;
    }
    goStep(Math.max(-1, draft.step - 1));
  }

  const taskBanner = useMemo(() => {
    if (saving) {
      return {
        ok: false,
        title: '正在写入世界',
        note: '草案正在写入本机 IndexedDB，完成后会直接进入该世界的空桌面。',
        state: '写入中',
      };
    }
    if (apiState.status === 'loading') {
      return {
        ok: false,
        title: '正在调用 API 创造世界',
        note: '正在根据你填写的种子角色请求 AI 接口，请稍候；生成完成后支持逐项二次修改。',
        state: '调用中',
      };
    }
    if (section === 'world' && draft.mode === 'world-to-characters' && !draft.text.bg.trim()) {
      return {
        ok: false,
        title: brief.task,
        note: brief.note,
        state: '待填写',
      };
    }
    if (section === 'seeds' && !canLeaveSeeds) {
      return {
        ok: false,
        title: brief.task,
        note: brief.note,
        state: '待填写',
      };
    }
    return {
      ok: section !== 'entry',
      title: brief.task,
      note: section === 'entry' ? brief.note : notice,
      state: brief.state,
    };
  }, [saving, apiState.status, section, draft.mode, draft.text.bg, canLeaveSeeds, brief, notice]);

  const dockStatus = (() => {
    if (saving) return '正在写入本地并准备进入世界';
    if (apiState.status === 'loading') return '正在调用 API 创造世界…';
    if (section === 'entry') {
      return draft.mode === 'characters-to-world' ? '角色生成世界：先填角色卡，再调用 API 创造世界' : '世界生成角色：先写世界观背景，再整理角色';
    }
    if (section === 'world') {
      const filled = filledCount(draft);
      const loreCount = draft.lore.filter((entry) => entry.content.trim()).length;
      return `已填 ${filled} / 4${loreCount > 0 ? ` · 世界书 ${loreCount} 条` : ''}`;
    }
    if (section === 'time') {
      const face = draft.calendar.face;
      const faceLabel = face === 'guofeng' ? '古风历' : face === 'xihuan' ? '西幻历' : face === 'custom' ? '自拟历' : '公历';
      if (draft.calendar.mode === 'sync') return `${faceLabel} · 与现实同步 · ×1`;
      if (draft.calendar.mode === 'free') return `${faceLabel} · 只在进入时计时`;
      const speed = face === 'custom' ? draft.calendar.speed : 1;
      return `${formatEraYear(draft.calendar.era, draft.calendar.year, face)} · ${faceLabel} · ×${speed}`;
    }
    if (section === 'cast') return `已选入 ${draft.selected.length} 位候选角色`;
    if (section === 'seeds') return `${draft.seeds.filter((item) => item.name.trim()).length} 位种子角色`;
    if (section === 'self') return draft.identity.mode === 'later' ? '身份留待进入世界后决定' : '已填写当前世界身份';
    return saving ? '正在写入本地并准备进入世界' : '草案预览 · 确认后写入并进入世界';
  })();

  const sectionBody = (() => {
    switch (section) {
      case 'world':
        return (
          <WorldSection
            draft={draft}
            patch={patch}
            apiState={apiState}
            onGenerateFromSeeds={() => void triggerApiWorldGeneration()}
            onCancelApi={cancelApiCall}
            onOpenSettings={() => navigate('/settings')}
          />
        );
      case 'time':
        return <TimeSection draft={draft} patch={patch} clock={clock} now={now} />;
      case 'cast':
        return <CastSection draft={draft} patch={patch} onReplacePortrait={handleReplacePortrait} />;
      case 'seeds':
        return <SeedsSection draft={draft} patch={patch} onReplacePortrait={handleReplacePortrait} />;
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
          选择从<strong>世界观</strong>出发，还是从<strong>角色卡</strong>出发。所有内容在确认前都只作为本地草案保留，可随时修改。
        </p>

        <div className="wf-dirs wf-rise" style={rise(1)} role="radiogroup" aria-label="创造世界方向">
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
              <b>{draft.mode === 'world-to-characters' ? '已选择' : '方向一'}</b>
            </div>
            <DirectionPlot direction="world" />
            <p className="wf-dir-seq">
              <b>世界观背景</b>
              <span>→ 时间引擎 → 候选角色</span>
            </p>
            <h2>
              世界生成角色
              <i>World first, then its people</i>
            </h2>
            <p className="wf-dir-copy">
              先写下故事的世界观背景，并按需补充关键词触发的规则世界书、年代与地点，再配置时间引擎与角色。
            </p>
            <dl className="wf-dir-io">
              <div>
                <dt>你提供</dt>
                <dd>
                  故事的世界观背景
                  <small>世界书、年代、地点均选填</small>
                </dd>
              </div>
              <div>
                <dt className="ai">系统协助</dt>
                <dd>
                  整理候选角色草案
                  <small>由你挑选、编辑或新增</small>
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
              <b>{draft.mode === 'characters-to-world' ? '已选择' : '方向二'}</b>
            </div>
            <DirectionPlot direction="people" />
            <p className="wf-dir-seq">
              <b>精简角色卡</b>
              <span>→ API 创造世界 → 二次修改</span>
            </p>
            <h2>
              角色生成世界
              <i>People first, the world grows from them</i>
            </h2>
            <p className="wf-dir-copy">
              以精简角色卡填写一位或几位角色作为种子；填写完成后调用已配置的 API 创造世界，并交由你二次修改。
            </p>
            <dl className="wf-dir-io">
              <div>
                <dt>你提供</dt>
                <dd>
                  一位或几位角色卡
                  <small>姓名必填，其余选填</small>
                </dd>
              </div>
              <div>
                <dt className="ai">API 生成</dt>
                <dd>
                  世界观与规则世界书
                  <small>生成后逐项可修改</small>
                </dd>
              </div>
            </dl>
            <span className="wf-dir-pick" aria-hidden="true" />
          </div>
        </div>

        <div className="wf-seed wf-rise" style={rise(2)}>
          <div className="wf-seed-head">
            <label htmlFor="wf-seed-input">补充灵感 / 方向提示</label>
            <span className="wf-tag wf-tag-opt">选填</span>
          </div>
          <small>
            可选填写一句整体基调、题材或你想保留的元素。留空也可以直接进入下一步。
          </small>
          <textarea
            id="wf-seed-input"
            rows={3}
            value={draft.seed}
            onChange={(event) => patch((current) => ({ ...current, seed: event.target.value }))}
            placeholder="可留空。写下希望在创作中保留的基调、题材或一条核心前提。"
          />
          <div className="wf-seed-actions">
            <button type="button" className="wf-ai" onClick={advance} disabled={busy}>
              {draft.mode === 'characters-to-world' ? '进入种子角色卡' : '进入世界观设定'}
            </button>
            <small>正式保存流程尚未开启，当前仅在本地暂存草案。</small>
          </div>
        </div>

        <p className="wf-footnote wf-rise" style={rise(3)}>
          两个方向最终都会经过世界观、时间引擎、角色与身份的整理，只是起点与 AI 参与环节不同。
        </p>
      </>
    );
  }

  return (
    <main className={'world-forge' + (busy ? ' is-busy' : '')} data-step={section}>
      <WorldForgeAmbience vertLabel={`SEA OF CONSCIOUSNESS // ${meta.latin.toUpperCase()}`} />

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
      </header>

      <nav className={'wf-rail' + (draft.step < 0 ? ' is-entry' : '')} aria-label="世界创建步骤">
        {railKeys.map((key, index) => {
          const current = index === stepIndex;
          const reachable = !busy && (index <= 1 || draft.reach >= index - 1);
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

      <div className="wf-stage">
        <aside className="wf-aside" aria-label="世界构成预览">
          <WorldMapPanel model={mapModel} />
        </aside>

        <div className="wf-main">
          <header className="wf-head">
            <span className="wf-head-num" aria-hidden="true">
              {pad(stepIndex)}
            </span>
            <p className="wf-head-kicker">
              {draft.step < 0 ? '开始之前' : `第 ${pad(draft.step + 1)} 步 · 共 ${pad(totalSteps)} 步`}
            </p>
            <h1 aria-label={meta.name}>{headline}</h1>
            <i className="wf-head-latin">{meta.latin}</i>
          </header>

          <div className={'wf-task' + (taskBanner.ok ? ' is-ok' : '')} role="status" aria-live="polite">
            <span className="mark" aria-hidden="true" />
            <div>
              <span className="wf-task-kicker">这一步要做的</span>
              <strong>{taskBanner.title}</strong>
              <small>{taskBanner.note}</small>
            </div>
            <span className="wf-task-state">{taskBanner.state}</span>
            <span className="wf-task-spark" aria-hidden="true" />
            <span className="wf-task-scan" aria-hidden="true" />
          </div>

          <dl className="wf-give">
            <div>
              <dt>你需要提供</dt>
              {brief.need.filter(Boolean).map((line) => (
                <dd key={line}>{line}</dd>
              ))}
            </div>
            <div>
              <dt className="ai">系统与 AI</dt>
              {brief.ai.filter(Boolean).map((line) => (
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
            {draft.step < 0 ? '返回世界大厅' : '上一步'}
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
        <div className="wf-marquee-row">
          <span>意识之海</span>
          <span>意识之海</span>
          <span>意识之海</span>
          <span>意识之海</span>
        </div>
        <div className="wf-marquee-row is-solid">
          <span>SEA OF CONSCIOUSNESS</span>
          <span>K(−t)</span>
          <span>SEA OF CONSCIOUSNESS</span>
          <span>K(−t)</span>
        </div>
      </div>
    </main>
  );
}
