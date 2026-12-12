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
  const blocking =
    pending.filter((item) => item.runs).length + result.conflicts.filter((conflict) => conflict.pick < 0).length;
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
            [group]: current.result.items[group].map((item) => (item.id === id ? { ...item, accepted: true } : item)),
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
            {item.ai ? (
              <span className="wf-tag wf-tag-ai">{item.accepted ? 'API 生成 · 已确认' : 'API 生成'}</span>
            ) : (
              <span className="wf-tag">用户输入</span>
            )}
            {item.runs ? <span className="wf-tag wf-tag-run">影响运行</span> : null}
          </span>
        </div>
        <div className="wf-it-value">
          {item.value.length > 1 ? (
            <ul>
              {item.value.map((line, index) => (
                <li key={`${item.id}-${index}`}>{line}</li>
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
              确认该项
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  const relEdges = (result.items.rel ?? [])
    .map((item) => {
      const [a, b] = item.label.split(' — ');
      if (!a || !b) return null;
      return { a, b, label: item.value[0] };
    })
    .filter((edge): edge is { a: string; b: string; label: string } => Boolean(edge));

  return (
    <div className="wf-res wf-rise" style={rise(0)}>
      <nav className="wf-rnav" role="tablist" aria-label="草案预览分段">
        {TABS.map((tab) => {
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
              onClick={() => setTab(tab.key)}
            >
              <span>{tab.label}</span>
              <span className="wf-rnav-count">{count > 0 ? count : ''}</span>
            </button>
          );
        })}
      </nav>

      <div className="wf-rbody">
        {result.tab === 'ov' ? (
          <>
            <div className="wf-ov">
              <div className="wf-ov-title">
                <h3>{draft.worldName.trim() || '未命名世界'}</h3>
                <span>{draft.mode === 'characters-to-world' ? 'Characters to World · Draft' : 'World to Characters · Draft'}</span>
                <p className="wf-lead">{draft.text.bg.trim() || '尚未填写故事的世界观背景。'}</p>
              </div>
            </div>
            <div className="wf-stat">
              <div>
                <b>{written}</b>
                <span>用户输入</span>
              </div>
              <div>
                <b>{confirmed}</b>
                <span>API 生成 · 已确认</span>
              </div>
              <div>
                <b>{pending.length}</b>
                <span>待你确认</span>
              </div>
              <div>
                <b>{result.conflicts.filter((conflict) => conflict.pick < 0).length}</b>
                <span>需留意项</span>
              </div>
            </div>
            <p className="wf-lead wf-is-small">
              当前仅展示草案预览，不会写入正式世界数据库。如需调整，可通过左侧步骤轨随时返回对应步骤修改。
            </p>
            {blocking > 0 ? (
              <div className="wf-ov-actions">
                <button type="button" className="wf-btn wf-btn-line" onClick={() => setTab('cf')}>
                  查看 {blocking} 项待确认内容
                </button>
              </div>
            ) : null}
          </>
        ) : null}

        {result.tab === 'cf' ? (
          <>
            <div className="wf-sec-head">
              <h2 className="wf-h2">
                待确认<i>Before you enter</i>
              </h2>
              {blocking > 0 ? <span className="wf-tag wf-tag-req">还有 {blocking} 项</span> : <span className="wf-tag">已核对</span>}
            </div>

            {result.conflicts.length === 0 && pending.filter((item) => item.runs).length === 0 ? (
              <p className="wf-items-empty">当前没有待处理的冲突或必确认项。</p>
            ) : null}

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
              {result.items[result.tab as ItemGroup].some((item) => item.ai && !item.accepted) ? (
                <button type="button" className="wf-ai" onClick={() => acceptSection(result.tab as ItemGroup)}>
                  本节全部确认
                </button>
              ) : null}
            </div>
            {result.tab === 'rel' ? (
              <RedThreadGraph
                nodes={Array.from(
                  new Map(
                    relEdges.flatMap((edge) => [
                      [edge.a, { id: edge.a, label: edge.a }] as const,
                      [edge.b, { id: edge.b, label: edge.b }] as const,
                    ]),
                  ).values(),
                )}
                edges={relEdges}
                empty="当前草案中还没有设置角色关系。"
              />
            ) : null}
            {(result.items[result.tab as ItemGroup] ?? []).map((item) => itemNode(result.tab as ItemGroup, item))}
          </>
        ) : null}
      </div>
    </div>
  );
}
