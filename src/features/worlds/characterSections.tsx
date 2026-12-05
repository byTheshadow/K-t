import { useState } from 'react';
import type { CSSProperties } from 'react';
import { TRAITS, VOICES, type CharacterDraft } from './worldCreationContent';
import type { Draft, Patch } from './worldDraft';
import { RedThreadGraph } from './worldVisuals';

const rise = (order: number) => ({ '--i': order } as CSSProperties);

function CharacterAvatar({ name }: { name: string }) {
  const initial = Array.from(name.trim())[0] ?? '未';
  return (
    <div className="wf-card-av" aria-hidden="true">
      <span className="hatch" />
      <span className="glyph">{initial}</span>
      <span className="ticks" />
    </div>
  );
}

function CharacterForm({
  value,
  onChange,
  withRelations,
  others,
}: {
  value: CharacterDraft;
  onChange: (next: CharacterDraft) => void;
  withRelations?: boolean;
  others?: CharacterDraft[];
}) {
  const relations = value.relations;
  return (
    <div className="wf-charform">
      <div className="wf-two">
        <div className="wf-fld">
          <label>
            姓名 <span className="wf-tag wf-tag-req">必填</span>
          </label>
          <input
            className="wf-input"
            value={value.name}
            placeholder="例如：沈砚"
            onChange={(event) => onChange({ ...value, name: event.target.value })}
          />
        </div>
        <div className="wf-fld">
          <label>身份</label>
          <input
            className="wf-input"
            value={value.role}
            placeholder="例如：邮差"
            onChange={(event) => onChange({ ...value, role: event.target.value })}
          />
        </div>
      </div>

      <div className="wf-fld">
        <label>外观</label>
        <textarea
          className="wf-input"
          rows={2}
          value={value.look}
          placeholder="例如：旧邮差制服，伞骨断了一根也不换"
          onChange={(event) => onChange({ ...value, look: event.target.value })}
        />
      </div>

      <div className="wf-fld">
        <div className="wf-lb">性格</div>
        <div className="wf-chips">
          {TRAITS.map((trait) => (
            <button
              key={trait}
              type="button"
              className="wf-chip"
              aria-pressed={value.traits.includes(trait)}
              onClick={() =>
                onChange({
                  ...value,
                  traits: value.traits.includes(trait)
                    ? value.traits.filter((item) => item !== trait)
                    : [...value.traits, trait],
                })
              }
            >
              {trait}
            </button>
          ))}
        </div>
      </div>

      <div className="wf-fld">
        <div className="wf-lb">表达方式</div>
        <div className="wf-chips">
          {VOICES.map((voice) => (
            <button
              key={voice}
              type="button"
              className="wf-chip"
              aria-pressed={value.voice === voice}
              onClick={() => onChange({ ...value, voice: value.voice === voice ? '' : voice })}
            >
              {voice}
            </button>
          ))}
        </div>
        <input
          className="wf-input"
          value={value.line}
          placeholder="一句示例台词，例如：“送到了。”"
          onChange={(event) => onChange({ ...value, line: event.target.value })}
        />
      </div>

      <div className="wf-fld">
        <label>目标</label>
        <input
          className="wf-input"
          value={value.goal}
          placeholder="例如：找到哥哥最后那封信的收件人"
          onChange={(event) => onChange({ ...value, goal: event.target.value })}
        />
      </div>

      {withRelations ? (
        <div className="wf-fld">
          <div className="wf-lb">关系</div>
          <p className="wf-hint">和其他种子之间的牵连。AI 也会补上它发现的关系。</p>
          {others && others.length > 0 ? (
            <>
              {relations.map((relation, index) => (
                <div className="wf-relrow" key={`${relation.to}-${index}`}>
                  <select
                    className="wf-select"
                    aria-label="与谁"
                    value={relation.to}
                    onChange={(event) =>
                      onChange({
                        ...value,
                        relations: relations.map((item, position) =>
                          position === index ? { ...item, to: event.target.value } : item,
                        ),
                      })
                    }
                  >
                    {others.map((other) => (
                      <option key={other.id} value={other.id}>
                        {other.name || '未命名'}
                      </option>
                    ))}
                  </select>
                  <input
                    className="wf-input"
                    aria-label="关系"
                    value={relation.label}
                    placeholder="例如：欠她一个人情"
                    onChange={(event) =>
                      onChange({
                        ...value,
                        relations: relations.map((item, position) =>
                          position === index ? { ...item, label: event.target.value } : item,
                        ),
                      })
                    }
                  />
                  <button
                    type="button"
                    className="wf-item-x"
                    aria-label="删除这条关系"
                    onClick={() => onChange({ ...value, relations: relations.filter((_, position) => position !== index) })}
                  >
                    ×
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="wf-lnk"
                onClick={() =>
                  onChange({ ...value, relations: [...relations, { to: others[0].id, label: '' }] })
                }
              >
                ＋ 添加一条关系
              </button>
            </>
          ) : (
            <p className="wf-hint">再添加一位种子，就可以在他们之间牵线。</p>
          )}
        </div>
      ) : null}
    </div>
  );
}

/* ───────── 种子角色 ───────── */

export function SeedsSection({ draft, patch }: { draft: Draft; patch: Patch }) {
  const index = Math.min(draft.seedIndex, draft.seeds.length - 1);
  const seed = draft.seeds[index] ?? draft.seeds[0];

  function updateSeed(next: CharacterDraft) {
    patch((current) => ({
      ...current,
      seeds: current.seeds.map((item, position) => (position === index ? next : item)),
    }));
  }

  function addSeed() {
    patch((current) => {
      const id = `s${Date.now()}`;
      return {
        ...current,
        seeds: [...current.seeds, { id, name: '', role: '', look: '', traits: [], voice: '', line: '', goal: '', relations: [] }],
        seedIndex: current.seeds.length,
      };
    });
  }

  function removeSeed() {
    patch((current) => {
      if (current.seeds.length <= 1) return current;
      const seeds = current.seeds.filter((_, position) => position !== index);
      return { ...current, seeds, seedIndex: Math.max(0, index - 1) };
    });
  }

  const namedSeeds = draft.seeds.filter((item) => item.name.trim());
  const nodes = [
    { id: 'world', label: '世界' },
    ...namedSeeds.map((item) => ({ id: item.id, label: item.name })),
  ];
  const edges = [
    ...namedSeeds.map((item) => ({ a: item.id, b: 'world' })),
    ...draft.seeds.flatMap((item) =>
      item.relations
        .filter((relation) => relation.to && draft.seeds.some((other) => other.id === relation.to))
        .map((relation) => ({ a: item.id, b: relation.to, label: relation.label })),
    ),
  ];

  return (
    <>
      <p className="wf-lead wf-rise" style={rise(0)}>
        放进一位或几位角色。世界会从他们之间长出来：他们的职业决定地点，他们的心事变成线索，他们之间的牵连就是规则。
      </p>

      <div className="wf-rise" style={rise(1)}>
        <RedThreadGraph nodes={nodes} edges={edges} empty="先写一个姓名，这里就会出现他和世界的关系。" />
      </div>

      <div className="wf-stabs wf-rise" style={rise(2)} role="tablist" aria-label="种子角色">
        {draft.seeds.map((item, position) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={position === index}
            onClick={() => patch((current) => ({ ...current, seedIndex: position }))}
          >
            <span>{item.name || '未命名'}</span>
            <small>
              {[item.name, item.role, item.look, item.voice, item.goal].filter((value) => value.trim()).length + (item.traits.length ? 1 : 0)}/6
            </small>
          </button>
        ))}
        <button type="button" className="wf-stabs-add" onClick={addSeed}>
          ＋ 添加种子
        </button>
      </div>

      <div className="wf-rise" style={rise(3)}>
        <CharacterForm value={seed} onChange={updateSeed} withRelations others={draft.seeds.filter((item) => item.id !== seed.id)} />
      </div>

      {draft.seeds.length > 1 ? (
        <button type="button" className="wf-lnk" onClick={removeSeed}>
          移除这位种子角色
        </button>
      ) : null}

      <p className="wf-footnote">只填姓名也能继续。空着的资料，AI 会结合其他种子补全，生成后由你确认。</p>
    </>
  );
}

/* ───────── 角色候选 ───────── */

export function CastSection({ draft, patch }: { draft: Draft; patch: Patch }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const selectedCharacters = draft.candidates.filter((item) => draft.selected.includes(item.id));
  const edges = selectedCharacters.flatMap((character) =>
    character.relations
      .filter((relation) => draft.selected.includes(relation.to))
      .map((relation) => ({ a: character.id, b: relation.to, label: relation.label })),
  );

  const fallbackEdges = selectedCharacters.slice(1).map((character, index) => ({
    a: selectedCharacters[index].id,
    b: character.id,
  }));

  function updateCandidate(id: string, next: CharacterDraft) {
    patch((current) => ({
      ...current,
      candidates: current.candidates.map((item) => (item.id === id ? next : item)),
    }));
  }

  function toggle(id: string) {
    patch((current) => ({
      ...current,
      selected: current.selected.includes(id)
        ? current.selected.filter((item) => item !== id)
        : [...current.selected, id],
    }));
  }

  return (
    <>
      <p className="wf-lead wf-rise" style={rise(0)}>
        这几位候选是按你写下的<strong>背景、特殊指导和地点</strong>推出来的草稿：身份取自你填的地点，目标取自你的设定。
        选入你想要的，也可以编辑、换掉某一位，或者自己添加。
      </p>

      <div className="wf-cbar wf-rise" style={rise(1)}>
        <p className="wf-micro">
          <span className="is-accent">已选入 {selectedCharacters.length} 位</span>
          <span>候选 {draft.candidates.length} 位</span>
        </p>
        <div className="wf-cbar-actions">
          <button
            type="button"
            className="wf-ai"
            onClick={() =>
              patch((current) => ({
                ...current,
                candidates: current.candidates.map((item) =>
                  current.selected.includes(item.id)
                    ? item
                    : { ...item, look: item.look.replace(/（已重新生成）$/, '') + '（已重新生成）' },
                ),
              }))
            }
          >
            换掉所有未选入的
          </button>
          <button
            type="button"
            className="wf-btn wf-btn-line"
            onClick={() =>
              patch((current) => ({
                ...current,
                candidates: [
                  ...current.candidates,
                  {
                    id: `c${Date.now()}`,
                    name: '新角色',
                    role: '',
                    look: '',
                    traits: [],
                    voice: '',
                    line: '',
                    goal: '',
                    relations: [],
                  },
                ],
              }))
            }
          >
            自己添加一位
          </button>
        </div>
      </div>

      <div className="wf-cards wf-rise" style={rise(2)}>
        {draft.candidates.map((candidate, index) => {
          const selected = draft.selected.includes(candidate.id);
          const editing = editingId === candidate.id;
          return (
            <article key={candidate.id} className={'wf-card' + (selected ? ' is-selected' : '')}>
              <header className="wf-card-head">
                <span>No-{String(index + 1).padStart(2, '0')}</span>
                <b>{selected ? '已选入' : '候选'}</b>
              </header>

              {editing ? (
                <div className="wf-card-edit">
                  <CharacterForm value={candidate} onChange={(next) => updateCandidate(candidate.id, next)} />
                  <button type="button" className="wf-btn wf-btn-line" onClick={() => setEditingId(null)}>
                    完成
                  </button>
                </div>
              ) : (
                <>
                  <CharacterAvatar name={candidate.name} />
                  <div className="wf-card-body">
                    <div className="wf-card-name">{candidate.name}</div>
                    <div className="wf-card-role">
                      {candidate.role || '身份未定'}
                    </div>
                    <p className="wf-card-line">{candidate.line || candidate.look || '还没有更多资料。'}</p>
                    <div className="wf-chips">
                      {candidate.traits.slice(0, 3).map((trait) => (
                        <span className="wf-chip is-static" key={trait}>
                          {trait}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="wf-card-act">
                    <button type="button" onClick={() => setEditingId(candidate.id)}>
                      编辑
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateCandidate(candidate.id, {
                          ...candidate,
                          look: candidate.look.replace(/（已重新生成）$/, '') + '（已重新生成）',
                        })
                      }
                    >
                      换一位
                    </button>
                  </div>
                </>
              )}

              <button type="button" className="wf-card-pick" aria-pressed={selected} onClick={() => toggle(candidate.id)}>
                {selected ? '已选入，点击移出' : '选入这个世界'}
              </button>
            </article>
          );
        })}
      </div>

      <div className="wf-sec wf-rise" style={rise(3)}>
        <h2 className="wf-h2">
          他们之间<i>Red threads</i>
        </h2>
        <p className="wf-hint">选入的角色之间，AI 牵了这些线。生成之后可以逐条确认或改写。</p>
        <RedThreadGraph
          nodes={selectedCharacters.map((character) => ({ id: character.id, label: character.name }))}
          edges={edges.length > 0 ? edges : fallbackEdges}
          empty="选入角色后，这里会出现他们之间的线。"
        />
      </div>
    </>
  );
}
