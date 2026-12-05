import type { CSSProperties } from 'react';
import type { Draft, Patch, ResultItem, ResultTab } from './worldDraft';
import { RedThreadGraph } from './worldVisuals';

const rise = (order: number) => ({ '--i': order } as CSSProperties);

const TABS: { key: ResultTab; label: string }[] = [
  { key: 'ov', label: '总览' },
  { key: 'world', label: '世界' },
  { key: 'time', label: '时间' },
  { key: 'cast', label: '角色' },
  { key: 'rel', label: '关系' },
  { key: 'self', label: '身份' },
  { key: 'cf', label: '待确认' },
];

const ITEM_GROUPS = ['world', 'time', 'cast', 'rel', 'self'] as const;
type ItemGroup = (typeof ITEM_GROUPS)[number];

function allItems(draft: Draft): ResultItem[] {
  const result = draft.result;
  if (!result) return [];
  return ITEM_GROUPS.flatMap((group) => result.items[group]);
}

export function ResultSection({ draft, patch }: { draft: Draft; patch: Patch }) {
  const result = draft.result;
  if (!result) return null;

  const pending = allItems(draft).filter((item) => item.ai && !item.accepted);
  const blocking = pending.filter((item) => item.runs).length + result.conflicts.filter((conflict) => conflict.pick < 0).length;
  const written = allItems(draft).filter((item) => !item.ai).length;
  const confirmed = allItems(draft).filter((item) => item.ai && item.accepted).length;

  function setTab(tab: ResultTab) {
    patch((current) => (current.result ? { ...current, result: { ...current.result, tab } } : current));
  }

  function acceptItem(group: ItemGroup, id: string) {
    patch((current) => {
      if (!current.result) return current;
      return {
        ...current,
        result: {
          ...current.result,
          items: {
            ...current.result.items,
            [group]: current.result.items[group].map((item) =>
              item.id === id ? { ...item, accepted: true } : item,
            ),
          },
        },
      };
    });
  }

  function acceptSection(group: ItemGroup) {
    patch((current) => {
      if (!current.result) return current;
      return {
        ...current,
        result: {
          ...current.result,
          items: {
            ...current.result.items,
            [group]: current.result.items[group].map((item) => ({ ...item, accepted: true })),
          },
        },
      };
    });
  }

  function pickConflict(id: string, index: number) {
    patch((current) => {
      if (!current.result) return current;
      return {
        ...current,
        result: {
          ...current.result,
          conflicts: current.result.conflicts.map((conflict) =>
            conflict.id === id ? { ...conflict, pick: conflict.pick === index ? -1 : index } : conflict,
          ),
        },
      };
    });
  }

  function itemNode(group: ItemGroup, item: ResultItem) {
    const pendingItem = item.ai && !item.accepted;
    return (
      <div className={'wf-it' + (item.accepted && item.ai ? ' is-accepted' : '')} key={item.id}>
        <div className="wf-it-head">
          <b>{item.label}</b>
          <span className="wf-it-tags">
            {item.ai ? <span className="wf-tag wf-tag-ai">{item.accepted ? 'AI 提议 · 已确认' : 'AI 提议'}</span> : <span className="wf-tag">你写的</span>}
            {item.runs ? <span className="wf-tag wf-tag-run">影响运行</span> : null}
          </span>
        </div>
        <div className="wf-it-value">
          {item.value.length > 1 ? (
            <ul>
              {item.value.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : (
            <p>{item.value[0]}</p>
          )}
        </div>
        {item.note ? <p className="wf-it-note">{item.note}</p> : null}
        {pendingItem ? (
          <div className="wf-it-actions">
            <button type="button" className="wf-btn wf-btn-line" onClick={() => acceptItem(group, item.id)}>
              确认
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  if (result.view === 'generating') {
    return (
      <>
        <p className="wf-lead wf-rise" style={rise(0)}>
          正在把你的输入写成一个世界。生成好的部分，可以先看。
        </p>
        <div className="wf-genwrap wf-rise" style={rise(1)}>
          <div className="wf-genlog" aria-live="polite">
            {result.log.map((line, index) => (
              <span key={`${line}-${index}`} className={index < result.log.length - 1 ? 'is-done' : ''}>
                — {line}
              </span>
            ))}
          </div>
          <div className="wf-pbar">
            <i style={{ transform: `scaleX(${result.progress / 100})` }} />
          </div>
          <p className="wf-micro">
            <span className="is-accent">生成中</span>
            <span>{result.progress}%</span>
          </p>
          <div className="wf-ready">
            {result.ready
              .filter((tab) => tab !== 'ov' && tab !== 'cf')
              .map((tab) => (
                <button key={tab} type="button" className="wf-chip" onClick={() => setTab(tab)}>
                  先看{TABS.find((item) => item.key === tab)?.label}
                </button>
              ))}
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="wf-res wf-rise" style={rise(0)}>
        <nav className="wf-rnav" role="tablist" aria-label="生成结果分段">
          {TABS.map((tab) => {
            const ready = result.ready.includes(tab.key);
            const count =
              tab.key === 'cf'
                ? blocking
                : tab.key === 'ov'
                  ? 0
                  : result.items[tab.key as ItemGroup].filter((item) => item.ai && !item.accepted).length;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={result.tab === tab.key}
                disabled={!ready}
                onClick={() => setTab(tab.key)}
              >
                <span>{tab.label}</span>
                <span className="wf-rnav-count">{ready ? (count > 0 ? count : '') : '生成中'}</span>
              </button>
            );
          })}
        </nav>

        <div className="wf-rbody">
          {result.tab === 'ov' ? (
            <>
              <div className="wf-ov">
                <div className="wf-ov-title">
                  <h3>{draft.worldName}</h3>
                  <span>The Paper Crane Ferry</span>
                  <p className="wf-lead">
                    {draft.text.bg.trim() || '一座被雨季包围的水镇。邮局只收一种信：折成纸鹤、写着真名的信。'}
                  </p>
                </div>
              </div>
              <div className="wf-stat">
                <div>
                  <b>{written}</b>
                  <span>你写的</span>
                </div>
                <div>
                  <b>{confirmed}</b>
                  <span>AI 提议，已确认</span>
                </div>
                <div>
                  <b>{pending.length}</b>
                  <span>等你确认</span>
                </div>
                <div>
                  <b>{result.conflicts.filter((conflict) => conflict.pick < 0).length}</b>
                  <span>设定冲突</span>
                </div>
              </div>
              <p className="wf-lead wf-is-small">
                从左侧逐段查看。标着「影响运行」的设定会改变对话和世界的走向，进入前需要确认；其余的可以进入后再改。
              </p>
              <div className="wf-ov-actions">
                <button type="button" className="wf-btn wf-btn-line" onClick={() => setTab('cf')}>
                  去确认 {blocking} 项
                </button>
              </div>
            </>
          ) : null}

          {result.tab === 'cf' ? (
            <>
              <div className="wf-sec-head">
                <h2 className="wf-h2">
                  待确认<i>Before you enter</i>
                </h2>
                {blocking > 0 ? <span className="wf-tag wf-tag-req">还有 {blocking} 项</span> : <span className="wf-tag">都确认好了</span>}
              </div>

              {result.conflicts.map((conflict) => (
                <div className={'wf-cf' + (conflict.pick >= 0 ? ' is-done' : '')} key={conflict.id}>
                  <h4>{conflict.title}</h4>
                  <p>{conflict.body}</p>
                  <div className="wf-cf-opts">
                    {conflict.options.map((option, index) => (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={conflict.pick === index}
                        onClick={() => pickConflict(conflict.id, index)}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              {pending
                .filter((item) => item.runs)
                .map((item) => {
                  const group = ITEM_GROUPS.find((key) => result.items[key].some((entry) => entry.id === item.id));
                  return group ? itemNode(group, item) : null;
                })}
            </>
          ) : null}

          {ITEM_GROUPS.includes(result.tab as ItemGroup) ? (
            <>
              <div className="wf-sec-head">
                <h2 className="wf-h2">
                  {TABS.find((tab) => tab.key === result.tab)?.label}
                  <i>{(result.items[result.tab as ItemGroup] ?? []).length} 项</i>
                </h2>
                <button type="button" className="wf-ai" onClick={() => acceptSection(result.tab as ItemGroup)}>
                  本节全部确认
                </button>
              </div>
              {result.tab === 'rel' ? (
                <RedThreadGraph
                  nodes={Array.from(
                    new Map(
                      (result.items.rel ?? []).flatMap((item) =>
                        item.label.split(' — ').map((name) => [name, { id: name, label: name }] as const),
                      ),
                    ).values(),
                  )}
                  edges={[]}
                  empty="还没有确认的关系。"
                />
              ) : null}
              {(result.items[result.tab as ItemGroup] ?? []).map((item) => itemNode(result.tab as ItemGroup, item))}
            </>
          ) : null}
        </div>
      </div>
    </>
  );
}
