import { useState } from 'react';
import type { CSSProperties } from 'react';
import { FIELD_DEFS, LIST_KEYS, type FieldKey, type ListKey, type TextKey } from './worldCreationContent';
import type { Draft, ListItem, Patch } from './worldDraft';
import { proposalVariants, seedNames } from './worldDerive';

const rise = (order: number) => ({ '--i': order } as CSSProperties);

const SOURCE_TEXT: Record<string, string> = { user: '用户输入', system: 'AI 补全', edited: '用户修改' };

function isListKey(key: FieldKey): key is ListKey {
  return (LIST_KEYS as readonly string[]).includes(key);
}

function fieldStatus(draft: Draft, key: FieldKey) {
  const filled = isListKey(key)
    ? draft.lists[key].length > 0
    : draft.text[key as TextKey].trim().length > 0;
  const required = key === 'bg';
  if (!filled) return required ? { className: 'st is-required', text: '必填' } : { className: 'st', text: '可空' };
  return draft.source[key] === 'system'
    ? { className: 'st is-ai', text: 'AI' }
    : { className: 'st is-filled', text: '已填' };
}

export function WorldSection({
  draft,
  patch,
  busy,
  onRegenerate,
}: {
  draft: Draft;
  patch: Patch;
  busy: boolean;
  onRegenerate: (key: FieldKey) => void;
}) {
  const [active, setActive] = useState<FieldKey>('bg');
  const [listInput, setListInput] = useState('');

  const definition = FIELD_DEFS.find((field) => field.key === active) ?? FIELD_DEFS[0];
  const listMode = isListKey(active);
  const variants = proposalVariants(active, draft);
  const variantIndex = (draft.proposals[active] ?? 0) % Math.max(1, variants.length);
  const proposal = variants[variantIndex] ?? '';
  const proposalOpen = draft.proposals[active] !== undefined;
  const seeds = seedNames(draft);

  function writeField(key: FieldKey, value: string) {
    patch((current) => ({
      ...current,
      source: { ...current.source, [key]: 'edited' },
      text: isListKey(key) ? current.text : { ...current.text, [key as TextKey]: value },
    }));
  }

  function setText(value: string) {
    if (listMode) return;
    writeField(active, value);
  }

  function setList(next: ListItem[]) {
    if (!listMode) return;
    patch((current) => ({
      ...current,
      lists: { ...current.lists, [active as ListKey]: next },
      source: { ...current.source, [active]: 'edited' },
    }));
  }

  function addListItem(value: string) {
    if (!listMode) return;
    const text = value.trim();
    if (!text) return;
    setList([...draft.lists[active as ListKey], { id: `${active}-${Date.now()}`, text, ai: false }]);
    setListInput('');
  }

  function adoptProposal() {
    if (listMode) {
      const values = (Array.isArray(proposal) ? proposal : [proposal]).filter((item) => item.trim());
      patch((current) => ({
        ...current,
        lists: {
          ...current.lists,
          [active as ListKey]: values.map((text, index) => ({
            id: `${active}-ai-${index}-${Date.now()}`,
            text,
            ai: true,
          })),
        },
        source: { ...current.source, [active]: 'system' },
        proposals: { ...current.proposals, [active]: undefined },
      }));
      return;
    }
    patch((current) => ({
      ...current,
      text: { ...current.text, [active as TextKey]: Array.isArray(proposal) ? proposal.join(' ') : proposal },
      source: { ...current.source, [active]: 'system' },
      proposals: { ...current.proposals, [active]: undefined },
    }));
  }

  function cycleProposal() {
    patch((current) => ({
      ...current,
      proposals: { ...current.proposals, [active]: (current.proposals[active] ?? 0) + 1 },
    }));
  }

  function dropProposal() {
    patch((current) => ({ ...current, proposals: { ...current.proposals, [active]: undefined } }));
  }

  const items = listMode ? draft.lists[active as ListKey] : [];
  const textValue = listMode ? '' : draft.text[active as TextKey];

  return (
    <>
      <p className="wf-lead wf-rise" style={rise(0)}>
        {draft.mode === 'characters-to-world' ? (
          <>
            AI 已经从
            <strong>{seeds.length > 0 ? seeds.join('、') : '你的种子角色'}</strong>
            身上推断了下面这些设定。逐项看看：采用、改写，或者换一个。
          </>
        ) : (
          <>
            世界设定是后续 AI 生成时使用的<strong>共享世界背景</strong>。角色私有的记忆、世界书和知识库不会自动写入这里。
          </>
        )}
      </p>

      <div className="wf-wgrid wf-rise" style={rise(1)}>
        <nav className="wf-fnav" role="tablist" aria-label="设定项">
          {FIELD_DEFS.map((field, index) => {
            const status = fieldStatus(draft, field.key);
            return (
              <button
                key={field.key}
                type="button"
                role="tab"
                id={`wf-field-tab-${index}`}
                aria-selected={field.key === active}
                aria-controls="wf-field-panel"
                className={field.key === active ? 'is-active' : ''}
                onClick={() => {
                  setActive(field.key);
                  setListInput('');
                }}
              >
                <span className="fi">{String(index + 1).padStart(2, '0')}</span>
                <span className="fn">{field.name}</span>
                <span className={status.className}>{status.text}</span>
              </button>
            );
          })}
        </nav>

        <div className={'wf-ed' + (busy ? ' is-generating' : '')} role="tabpanel" id="wf-field-panel">
          <span className="wf-scanwrap" aria-hidden="true" />
          <div className="wf-ed-head">
            <span className="wf-ed-no">
              <span>
                {String(FIELD_DEFS.indexOf(definition) + 1).padStart(2, '0')} / {String(FIELD_DEFS.length).padStart(2, '0')}
              </span>
              {definition.name}
              <i>{definition.latin}</i>
            </span>
            <span className="wf-ed-tags">
              {definition.required ? <span className="wf-tag wf-tag-req">必填</span> : <span className="wf-tag wf-tag-opt">可留空</span>}
              {definition.runs ? <span className="wf-tag wf-tag-run">影响世界运行</span> : null}
              <span className={'wf-source is-' + draft.source[active]}>{SOURCE_TEXT[draft.source[active]]}</span>
            </span>
          </div>

          <h2 className="wf-q">{definition.question}</h2>
          <p className="wf-use">
            <b>AI 会用它</b>
            {definition.use}
          </p>

          {listMode ? (
            <>
              <div className="wf-items">
                {items.length > 0 ? (
                  items.map((item) => (
                    <div className="wf-item" key={item.id}>
                      <p>
                        {item.text}
                        {item.ai ? <span className="wf-tag wf-tag-ai">AI</span> : null}
                      </p>
                      <button
                        type="button"
                        className="wf-item-x"
                        onClick={() => setList(items.filter((entry) => entry.id !== item.id))}
                        aria-label="删除"
                      >
                        ×
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="wf-items-empty">还没有内容。在下面写一条，或点一个示例。</p>
                )}
              </div>
              <div className="wf-addrow">
                <label className="wf-visually-hidden" htmlFor="wf-list-input">
                  {definition.placeholder}
                </label>
                <input
                  id="wf-list-input"
                  className="wf-input"
                  value={listInput}
                  placeholder={definition.placeholder}
                  onChange={(event) => setListInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      addListItem(listInput);
                    }
                  }}
                />
                <button type="button" className="wf-btn wf-btn-line" onClick={() => addListItem(listInput)}>
                  添加
                </button>
              </div>
            </>
          ) : (
            <>
              <label className="wf-visually-hidden" htmlFor="wf-field-input">
                {definition.name}
              </label>
              <textarea
                id="wf-field-input"
                className={'wf-big' + (definition.required ? ' is-required' : '')}
                rows={4}
                value={textValue}
                placeholder={definition.placeholder}
                onChange={(event) => setText(event.target.value)}
              />
            </>
          )}

          <div className="wf-egs">
            <span>没有头绪？点一个{listMode ? '直接加入' : '填进去再改'}：</span>
            {definition.examples.map((example) => (
              <button
                key={example}
                type="button"
                className="wf-chip wf-chip-eg"
                onClick={() => {
                  if (listMode) addListItem(example);
                  else setText(example);
                }}
              >
                {example}
              </button>
            ))}
          </div>

          <ul className="wf-ftips">
            {definition.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>

          <div className="wf-field-act">
            <button
              type="button"
              className={'wf-ai' + (busy ? ' is-busy' : '')}
              onClick={() => onRegenerate(active)}
              disabled={busy}
            >
              {busy ? '正在生成…' : proposalOpen ? '再换一个提议' : '请 AI 根据已有设定提议'}
            </button>
          </div>

          {proposalOpen ? (
            <div className="wf-prop">
              <div className="wf-prop-label">
                <span>AI 提议</span>
                <span>{definition.name}</span>
                <span>
                  {variantIndex + 1} / {variants.length}
                </span>
              </div>
              <div className="wf-prop-body">
                {Array.isArray(proposal) ? (
                  <ul>
                    {proposal.map((line, index) => (
                      <li key={`${line}-${index}`}>{line}</li>
                    ))}
                  </ul>
                ) : (
                  <p>{proposal}</p>
                )}
              </div>
              <p className="wf-prop-why">采用后才会写入世界，之后仍然可以改写。</p>
              <div className="wf-prop-actions">
                <button type="button" className="wf-btn wf-btn-line" onClick={adoptProposal}>
                  {listMode ? '全部加入' : '采用'}
                </button>
                <button type="button" className="wf-btn wf-btn-line" onClick={cycleProposal}>
                  换一个
                </button>
                <button type="button" className="wf-btn wf-btn-line" onClick={dropProposal}>
                  不要
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
