import { useState } from 'react';
import type { CSSProperties } from 'react';
import {
  FIELD_DEFS,
  LIST_KEYS,
  type FieldKey,
  type ListKey,
  type TextKey,
} from './worldCreationContent';
import type { Draft, ListItem, LoreEntry, Patch } from './worldDraft';
import { seedNames } from './worldDerive';
import { SvgIcon } from '../../components/SvgIcon';

const rise = (order: number) => ({ '--i': order } as CSSProperties);

const SOURCE_TEXT: Record<string, string> = { user: '用户输入', system: 'API 生成', edited: '已修改' };

export type WorldApiState = {
  status: 'idle' | 'loading' | 'success' | 'error';
  error: string;
  endpointInfo: string;
};

function isListKey(key: FieldKey): key is ListKey {
  return (LIST_KEYS as readonly string[]).includes(key);
}

function parseKeywords(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[,，、;\n\s]+/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  );
}

function fieldStatus(draft: Draft, key: FieldKey) {
  if (key === 'guide') {
    const count = draft.lore.filter((entry) => entry.content.trim().length > 0).length;
    if (count === 0) return { className: 'st', text: '选填' };
    if (draft.source.guide === 'system' && draft.lore.some((entry) => entry.ai)) {
      return { className: 'st is-ai', text: `API · ${count}` };
    }
    return { className: 'st is-filled', text: `${count} 条` };
  }

  if (isListKey(key)) {
    const count = draft.lists[key].length;
    if (count === 0) return { className: 'st', text: '选填' };
    if (draft.source[key] === 'system' && draft.lists[key].some((item) => item.ai)) {
      return { className: 'st is-ai', text: `API · ${count}` };
    }
    return { className: 'st is-filled', text: `${count} 处` };
  }

  const filled = draft.text[key as TextKey].trim().length > 0;
  const required = key === 'bg';
  if (!filled) {
    return required ? { className: 'st is-required', text: '必填' } : { className: 'st', text: '选填' };
  }
  return draft.source[key] === 'system'
    ? { className: 'st is-ai', text: 'API' }
    : { className: 'st is-filled', text: '已填' };
}

export function WorldSection({
  draft,
  patch,
  apiState,
  onGenerateFromSeeds,
  onCancelApi,
  onOpenSettings,
}: {
  draft: Draft;
  patch: Patch;
  apiState: WorldApiState;
  onGenerateFromSeeds: () => void;
  onCancelApi: () => void;
  onOpenSettings: () => void;
}) {
  const [active, setActive] = useState<FieldKey>('bg');
  const [seen, setSeen] = useState<Set<FieldKey>>(() => new Set(['bg']));
  const [listInput, setListInput] = useState('');
  const [loreKeyInput, setLoreKeyInput] = useState('');
  const [loreContentInput, setLoreContentInput] = useState('');

  const definition = FIELD_DEFS.find((field) => field.key === active) ?? FIELD_DEFS[0];
  const listMode = definition.kind === 'list';
  const loreMode = definition.kind === 'lore';
  const seeds = seedNames(draft);
  const isCharFirst = draft.mode === 'characters-to-world';

  function writeText(key: TextKey, value: string) {
    patch((current) => ({
      ...current,
      source: {
        ...current.source,
        [key]: current.source[key] === 'system' ? 'edited' : 'user',
      },
      text: { ...current.text, [key]: value },
    }));
  }

  function setList(next: ListItem[]) {
    patch((current) => ({
      ...current,
      lists: { ...current.lists, [active as ListKey]: next },
      source: {
        ...current.source,
        [active]: current.source[active] === 'system' ? 'edited' : 'user',
      },
    }));
  }

  function addListItem(value: string) {
    const text = value.trim();
    if (!text) return;
    setList([...draft.lists[active as ListKey], { id: `${active}-${Date.now()}`, text, ai: false }]);
    setListInput('');
  }

  function updateLore(next: LoreEntry[]) {
    patch((current) => ({
      ...current,
      lore: next,
      source: {
        ...current.source,
        guide: current.source.guide === 'system' ? 'edited' : 'user',
      },
    }));
  }

  function addLoreEntry() {
    const content = loreContentInput.trim();
    if (!content) return;
    const keys = parseKeywords(loreKeyInput);
    updateLore([
      ...draft.lore,
      {
        id: `lore-${Date.now()}`,
        keys,
        content,
        ai: false,
      },
    ]);
    setLoreKeyInput('');
    setLoreContentInput('');
  }

  function editLoreEntry(id: string, updater: (entry: LoreEntry) => LoreEntry) {
    updateLore(
      draft.lore.map((entry) => (entry.id === id ? { ...updater(entry), ai: false } : entry)),
    );
  }

  function removeLoreEntry(id: string) {
    updateLore(draft.lore.filter((entry) => entry.id !== id));
  }

  if (isCharFirst && apiState.status === 'loading') {
    return (
      <section className="wf-api-stage wf-rise" style={rise(0)} aria-live="polite">
        <div className="wf-api-box">
          <div className="wf-api-head">
            <span className="wf-api-dot" aria-hidden="true" />
            <span>API WORLD GENERATION</span>
          </div>
          <h2 className="wf-api-title">正在调用 API 创造世界</h2>
          <p className="wf-api-copy">
            正在将你填写的种子角色发送至设置页配置的 AI 接口，推演世界观背景、规则世界书与可选地点。生成完成后，每一项都支持你二次修改。
          </p>
          {seeds.length > 0 ? (
            <div className="wf-chips">
              {seeds.map((name) => (
                <span className="wf-chip is-static" key={name}>
                  {name}
                </span>
              ))}
            </div>
          ) : null}
          <div className="wf-api-scanbar" aria-hidden="true">
            <i />
          </div>
          <div className="wf-api-actions">
            <button type="button" className="wf-btn wf-btn-line" onClick={onCancelApi}>
              取消本次调用
            </button>
          </div>
        </div>
      </section>
    );
  }

  const items = listMode ? draft.lists[active as ListKey] : [];
  const textValue = !listMode && !loreMode ? draft.text[active as TextKey] : '';

  return (
    <>
      <p className="wf-lead wf-rise" style={rise(0)}>
        {isCharFirst ? (
          <>
            以下世界草案由 <strong>{seeds.length > 0 ? seeds.join('、') : '你的种子角色'}</strong> 通过 API 生成。你可以直接修改任意条目，或重新调用 API 生成。
          </>
        ) : (
          <>
            这里填写的内容是当前世界的<strong>共享世界观背景</strong>。规则世界书按关键词触发，年代与地点均为选填，不会强行占满上下文。
          </>
        )}
      </p>

      {isCharFirst ? (
        <div className={'wf-api-banner wf-rise' + (apiState.status === 'error' ? ' is-error' : '')} style={rise(1)}>
          <div className="wf-api-banner-text">
            <b>
              {apiState.status === 'error'
                ? 'API 调用未完成'
                : apiState.status === 'success'
                  ? '已通过 API 生成世界草案'
                  : '等待通过 API 生成世界草案'}
            </b>
            <p>
              {apiState.status === 'error'
                ? apiState.error
                : apiState.status === 'success'
                  ? `来源：${apiState.endpointInfo}。以下所有字段均可直接二次修改，确认前不会保存为正式世界。`
                  : '点击下方按钮调用设置页配置的 AI 接口，以种子角色为起点生成世界。'}
            </p>
          </div>
          <div className="wf-api-banner-actions">
            <button type="button" className="wf-ai" onClick={onGenerateFromSeeds}>
              <SvgIcon name="refresh" />
              {apiState.status === 'success' ? '重新调用 API 生成' : '调用 API 创造世界'}
            </button>
            {apiState.status === 'error' ? (
              <button type="button" className="wf-btn wf-btn-line" onClick={onOpenSettings}>
                前往设置页配置 API
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="wf-name-row wf-rise" style={rise(1)}>
        <label htmlFor="wf-world-name">
          世界名称 <span className="wf-tag wf-tag-opt">选填，可稍后命名</span>
        </label>
        <input
          id="wf-world-name"
          className="wf-input"
          value={draft.worldName}
          placeholder="给这个世界起一个名字（可留空）"
          onChange={(event) => patch((current) => ({ ...current, worldName: event.target.value }))}
        />
      </div>

      <div className="wf-wgrid wf-rise" style={rise(2)}>
        <nav className="wf-fnav" role="tablist" aria-label="世界设定项">
          {FIELD_DEFS.map((field, index) => {
            const status = fieldStatus(draft, field.key);
            const unread = !seen.has(field.key);
            const hintNext = draft.text.bg.trim().length > 0 && field.key === 'guide' && unread;
            return (
              <button
                key={field.key}
                type="button"
                role="tab"
                id={`wf-field-tab-${index}`}
                aria-selected={field.key === active}
                aria-controls="wf-field-panel"
                className={
                  (field.key === active ? 'is-active' : '') +
                  (unread && field.key !== active ? ' is-unread' : '') +
                  (hintNext ? ' is-hint' : '')
                }
                onClick={() => {
                  setActive(field.key);
                  setSeen((current) => new Set(current).add(field.key));
                  setListInput('');
                }}
              >
                <span className="fi">{String(index + 1).padStart(2, '0')}</span>
                <span className="fn">{field.name}</span>
                <span className={status.className}>{unread && field.key !== 'bg' ? '未看' : status.text}</span>
              </button>
            );
          })}
        </nav>

        <div className="wf-ed" role="tabpanel" id="wf-field-panel">
          <div className="wf-ed-head">
            <span className="wf-ed-no">
              <span>
                {String(FIELD_DEFS.indexOf(definition) + 1).padStart(2, '0')} / {String(FIELD_DEFS.length).padStart(2, '0')}
              </span>
              {definition.name}
              <i>{definition.latin}</i>
            </span>
            <span className="wf-ed-tags">
              {definition.required ? (
                <span className="wf-tag wf-tag-req">必填</span>
              ) : (
                <span className="wf-tag wf-tag-opt">选填</span>
              )}
              {definition.runs ? <span className="wf-tag wf-tag-run">影响运行</span> : null}
              <span className={'wf-source is-' + draft.source[active]}>
                <i aria-hidden="true" />
                {SOURCE_TEXT[draft.source[active]]}
              </span>
            </span>
          </div>

          <h2 className="wf-q">{definition.question}</h2>
          <p className="wf-use">
            <b>上下文用法</b>
            {definition.use}
          </p>

          {loreMode ? (
            <div className="wf-lore">
              <div className="wf-lore-list">
                {draft.lore.length > 0 ? (
                  draft.lore.map((entry, idx) => (
                    <div className="wf-lore-card" key={entry.id}>
                      <div className="wf-lore-card-head">
                        <span className="wf-lore-no">ENTRY {String(idx + 1).padStart(2, '0')}</span>
                        {entry.ai ? <span className="wf-tag wf-tag-ai">API 生成</span> : <span className="wf-tag">手动条目</span>}
                        <button
                          type="button"
                          className="wf-item-x"
                          aria-label="删除这条世界书"
                          onClick={() => removeLoreEntry(entry.id)}
                        >
                          <SvgIcon name="close" />
                        </button>
                      </div>
                      <label className="wf-lore-sublabel">
                        <span>触发关键词</span>
                        <input
                          className="wf-input is-flat"
                          value={entry.keys.join('、')}
                          placeholder="用逗号、顿号或空格分隔"
                          onChange={(event) =>
                            editLoreEntry(entry.id, (item) => ({
                              ...item,
                              keys: parseKeywords(event.target.value),
                            }))
                          }
                        />
                      </label>
                      <label className="wf-lore-sublabel">
                        <span>具体规则 / 设定内容</span>
                        <textarea
                          className="wf-input"
                          rows={2}
                          value={entry.content}
                          placeholder="写明当关键词被提及后生效的具体设定"
                          onChange={(event) =>
                            editLoreEntry(entry.id, (item) => ({
                              ...item,
                              content: event.target.value,
                            }))
                          }
                        />
                      </label>
                    </div>
                  ))
                ) : (
                  <p className="wf-items-empty">还没有规则世界书条目。这项选填，需要时可在下方按「关键词 + 具体内容」添加。</p>
                )}
              </div>

              <div className="wf-lore-composer">
                <div className="wf-fld">
                  <label htmlFor="wf-lore-keys">触发关键词</label>
                  <input
                    id="wf-lore-keys"
                    className="wf-input"
                    value={loreKeyInput}
                    placeholder={definition.placeholder}
                    onChange={(event) => setLoreKeyInput(event.target.value)}
                  />
                </div>
                <div className="wf-fld">
                  <label htmlFor="wf-lore-content">具体内容</label>
                  <textarea
                    id="wf-lore-content"
                    className="wf-input"
                    rows={3}
                    value={loreContentInput}
                    placeholder="填写这条规则或设定的具体内容。仅在命中上述关键词时提供给 AI。"
                    onChange={(event) => setLoreContentInput(event.target.value)}
                  />
                </div>
                <div className="wf-field-act">
                  <button
                    type="button"
                    className="wf-btn wf-btn-line"
                    disabled={!loreContentInput.trim()}
                    onClick={addLoreEntry}
                  >
                    <SvgIcon name="plus" />
                    添加一条世界书
                  </button>
                  <small>不添加也可以直接进入下一步。</small>
                </div>
              </div>
            </div>
          ) : listMode ? (
            <>
              <div className="wf-items">
                {items.length > 0 ? (
                  items.map((item) => (
                    <div className="wf-item" key={item.id}>
                      <p>
                        {item.text}
                        {item.ai ? <span className="wf-tag wf-tag-ai">API</span> : null}
                      </p>
                      <button
                        type="button"
                        className="wf-item-x"
                        onClick={() => setList(items.filter((entry) => entry.id !== item.id))}
                        aria-label="删除"
                      >
                        <SvgIcon name="close" />
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="wf-items-empty">还没有单独列出的地点。此项选填，可直接留空，或按需添加。</p>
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
                  <SvgIcon name="plus" />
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
                rows={5}
                value={textValue}
                placeholder={definition.placeholder}
                onChange={(event) => writeText(active as TextKey, event.target.value)}
              />
            </>
          )}

          <ul className="wf-ftips">
            {definition.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
          {active === 'bg' && draft.text.bg.trim() && !seen.has('guide') ? (
            <p className="wf-unread-hint">
              左边还有未打开的选填项，例如规则世界书。不填也可以下一步；点开一次，提示就会收掉。
            </p>
          ) : null}
        </div>
      </div>
    </>
  );
}
