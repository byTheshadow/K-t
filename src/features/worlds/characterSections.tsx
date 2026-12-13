import { useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { prepareImage } from '../../services/media/imageStorage';
import { blankCharacter, type CharacterDraft } from './worldCreationContent';
import type { Draft, Patch } from './worldDraft';
import { deriveCandidates } from './worldDerive';
import { RedThreadGraph } from './worldVisuals';
import { SvgIcon } from '../../components/SvgIcon';

const rise = (order: number) => ({ '--i': order } as CSSProperties);

function CharacterAvatar({ name, portraitUrl }: { name: string; portraitUrl?: string }) {
  const initial = Array.from(name.trim())[0] ?? '未';
  return (
    <div className="wf-card-av" aria-hidden={!portraitUrl}>
      {portraitUrl ? (
        <img className="wf-card-photo" src={portraitUrl} alt={name ? `${name} 的角色预览图` : '角色预览图'} />
      ) : (
        <>
          <span className="hatch" />
          <span className="glyph">{initial}</span>
        </>
      )}
      <span className="ticks" />
    </div>
  );
}

function filledCardCount(item: CharacterDraft): number {
  let count = 0;
  if (item.name.trim()) count += 1;
  if (item.portraitUrl) count += 1;
  if (item.appearance.trim()) count += 1;
  if (item.background.trim()) count += 1;
  if (item.notes.trim()) count += 1;
  if (item.relations.length > 0) count += 1;
  return count;
}

/**
 * 精简角色卡表单（参考 SillyTavern 紧凑字段）：
 * 姓名、图片、外貌词、身份背景、其他补充信息、关系。
 */
function CharacterForm({
  value,
  onChange,
  onReplacePortrait,
  others,
  nameRequired,
}: {
  value: CharacterDraft;
  onChange: (next: CharacterDraft) => void;
  onReplacePortrait: (previousUrl: string, nextUrl: string) => void;
  others: CharacterDraft[];
  nameRequired?: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const relations = value.relations;
  const [portraitError, setPortraitError] = useState('');
  const [portraitBusy, setPortraitBusy] = useState(false);

  async function handleFileChange(file?: File) {
    if (!file) return;
    setPortraitError('');
    setPortraitBusy(true);
    try {
      const prepared = await prepareImage(file);
      const nextUrl = URL.createObjectURL(prepared.blob);
      onReplacePortrait(value.portraitUrl, nextUrl);
      onChange({ ...value, portraitUrl: nextUrl, portraitPrepared: prepared });
    } catch (error) {
      setPortraitError(error instanceof Error ? error.message : '图片无法使用。');
    } finally {
      setPortraitBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function clearPortrait() {
    if (!value.portraitUrl && !value.portraitPrepared) return;
    onReplacePortrait(value.portraitUrl, '');
    onChange({ ...value, portraitUrl: '', portraitPrepared: undefined });
  }

  return (
    <div className="wf-charform wf-st-card">
      <div className="wf-st-top">
        <div className="wf-st-portrait">
          <CharacterAvatar name={value.name} portraitUrl={value.portraitUrl} />
          <div className="wf-st-portrait-actions">
            <button
              type="button"
              className="wf-btn wf-btn-line wf-btn-sm"
              disabled={portraitBusy}
              onClick={() => fileRef.current?.click()}
            >
              <SvgIcon name="image" />
              {portraitBusy ? '压缩中…' : value.portraitUrl ? '更换图片' : '上传图片'}
            </button>
            {value.portraitUrl ? (
              <button type="button" className="wf-lnk" onClick={clearPortrait} disabled={portraitBusy}>
                移除
              </button>
            ) : null}
          </div>
          <small className="wf-st-portrait-note">进入应用前会压缩；确认创建后写入本地媒体库。删除即从库中去掉原图与缩略图。</small>
          {portraitError ? <small className="wf-st-portrait-note">{portraitError}</small> : null}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => handleFileChange(event.target.files?.[0])}
          />
        </div>

        <div className="wf-st-basic">
          <div className="wf-fld">
            <label>
              角色姓名 {nameRequired ? <span className="wf-tag wf-tag-req">必填</span> : <span className="wf-tag wf-tag-opt">可编辑</span>}
            </label>
            <input
              className="wf-input"
              value={value.name}
              placeholder="输入角色姓名或称呼"
              onChange={(event) => onChange({ ...value, name: event.target.value })}
            />
          </div>

          <div className="wf-fld">
            <label>
              外貌词 <span className="wf-tag wf-tag-opt">选填</span>
            </label>
            <input
              className="wf-input"
              value={value.appearance}
              placeholder="发型、穿着、气质关键词等简短外貌描写"
              onChange={(event) => onChange({ ...value, appearance: event.target.value })}
            />
          </div>
        </div>
      </div>

      <div className="wf-fld">
        <label>
          身份背景 <span className="wf-tag wf-tag-opt">选填</span>
        </label>
        <textarea
          className="wf-input"
          rows={3}
          value={value.background}
          placeholder="角色的身份、职业、来历或当前处境"
          onChange={(event) => onChange({ ...value, background: event.target.value })}
        />
      </div>

      <div className="wf-fld">
        <label>
          其他补充信息 <span className="wf-tag wf-tag-opt">选填</span>
        </label>
        <textarea
          className="wf-input"
          rows={2}
          value={value.notes}
          placeholder="性格倾向、说话习惯、秘密或希望保留的设定补充"
          onChange={(event) => onChange({ ...value, notes: event.target.value })}
        />
      </div>

      <div className="wf-fld">
        <div className="wf-lb">
          关系 <span className="wf-tag wf-tag-opt">选填</span>
        </div>
        {others.length > 0 ? (
          <>
            {relations.map((relation, index) => (
              <div className="wf-relrow" key={`${relation.to}-${index}`}>
                <select
                  className="wf-select"
                  aria-label="关系对象"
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
                      {other.name.trim() || '未命名角色'}
                    </option>
                  ))}
                </select>
                <input
                  className="wf-input"
                  aria-label="关系说明"
                  value={relation.label}
                  placeholder="一句话描述两者关系"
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
                  <SvgIcon name="close" />
                </button>
              </div>
            ))}
            <button
              type="button"
              className="wf-lnk wf-inline-icon"
              onClick={() => onChange({ ...value, relations: [...relations, { to: others[0].id, label: '' }] })}
            >
              <SvgIcon name="plus" />
              添加一条关系
            </button>
          </>
        ) : (
          <p className="wf-hint">添加第二位角色后，即可在此建立角色之间的关系连线。</p>
        )}
      </div>
    </div>
  );
}

/* ───────── 种子角色（角色生成世界） ───────── */

export function SeedsSection({
  draft,
  patch,
  onReplacePortrait,
}: {
  draft: Draft;
  patch: Patch;
  onReplacePortrait: (previousUrl: string, nextUrl: string) => void;
}) {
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
      const id = `seed-${Date.now()}`;
      return {
        ...current,
        seeds: [...current.seeds, blankCharacter(id)],
        seedIndex: current.seeds.length,
      };
    });
  }

  function removeSeed() {
    if (draft.seeds.length <= 1) return;
    if (seed.portraitUrl) onReplacePortrait(seed.portraitUrl, '');
    patch((current) => {
      if (current.seeds.length <= 1) return current;
      const seeds = current.seeds.filter((_, position) => position !== index);
      return { ...current, seeds, seedIndex: Math.max(0, index - 1) };
    });
  }

  const namedSeeds = draft.seeds.filter((item) => item.name.trim());
  const nodes = [
    { id: 'world', label: draft.worldName.trim() || '待创造的世界' },
    ...namedSeeds.map((item) => ({ id: item.id, label: item.name.trim() })),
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
        以精简角色卡填写一位或几位种子角色。填完点击下一步后，系统将<strong>调用你配置的 API</strong>，以这些角色为起点创造世界草案，生成结果仍可二次修改。
      </p>

      <div className="wf-rise" style={rise(1)}>
        <RedThreadGraph nodes={nodes} edges={edges} empty="填写第一位角色姓名后，这里会呈现角色与待创造世界的关系连线。" />
      </div>

      <div className="wf-stabs wf-rise" style={rise(2)} role="tablist" aria-label="种子角色列表">
        {draft.seeds.map((item, position) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={position === index}
            onClick={() => patch((current) => ({ ...current, seedIndex: position }))}
          >
            <span>{item.name.trim() || '未命名角色'}</span>
            <small>{filledCardCount(item)}/6</small>
          </button>
        ))}
        <button type="button" className="wf-stabs-add wf-inline-icon" onClick={addSeed}>
          <SvgIcon name="plus" />
          添加角色
        </button>
      </div>

      <div className="wf-rise" style={rise(3)}>
        <CharacterForm
          value={seed}
          onChange={updateSeed}
          onReplacePortrait={onReplacePortrait}
          others={draft.seeds.filter((item) => item.id !== seed.id)}
          nameRequired
        />
      </div>

      {draft.seeds.length > 1 ? (
        <button type="button" className="wf-lnk" onClick={removeSeed}>
          移除当前种子角色
        </button>
      ) : null}

      <p className="wf-footnote">只填姓名也能继续；其余字段留空时，API 会结合已有信息进行合理补全，并在下一步交由你修改。</p>
    </>
  );
}

/* ───────── 候选角色（世界生成角色） ───────── */

export function CastSection({
  draft,
  patch,
  onReplacePortrait,
}: {
  draft: Draft;
  patch: Patch;
  onReplacePortrait: (previousUrl: string, nextUrl: string) => void;
}) {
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

  function replaceUnselected() {
    patch((current) => {
      const fresh = deriveCandidates(current, String(Date.now()));
      let cursor = 0;
      const nextCandidates = current.candidates.map((item) => {
        if (current.selected.includes(item.id)) return item;
        const replacement = fresh[cursor % fresh.length];
        cursor += 1;
        return { ...replacement, id: `cand-${Date.now()}-${cursor}` };
      });
      return { ...current, candidates: nextCandidates };
    });
  }

  function replaceOne(id: string) {
    patch((current) => {
      const fresh = deriveCandidates(current, `${id}-${Date.now()}`)[0];
      return {
        ...current,
        candidates: current.candidates.map((item) => (item.id === id ? { ...fresh, id } : item)),
      };
    });
  }

  return (
    <>
      <p className="wf-lead wf-rise" style={rise(0)}>
        当前为世界先方向的<strong>本地候选角色草案</strong>（精简角色卡结构）。勾选想要保留的角色，可以直接编辑或手动新增。
      </p>

      <div className="wf-cbar wf-rise" style={rise(1)}>
        <p className="wf-micro">
          <span className="is-accent">已选入 {selectedCharacters.length} 位</span>
          <span>候选共 {draft.candidates.length} 位</span>
        </p>
        <div className="wf-cbar-actions">
          <button type="button" className="wf-ai" onClick={replaceUnselected}>
            <SvgIcon name="refresh" />
            刷新未选入候选
          </button>
          <button
            type="button"
            className="wf-btn wf-btn-line"
            onClick={() => {
              const id = `custom-${Date.now()}`;
              patch((current) => ({
                ...current,
                candidates: [...current.candidates, { ...blankCharacter(id), name: '新角色' }],
                selected: [...current.selected, id],
              }));
              setEditingId(id);
            }}
          >
            <SvgIcon name="plus" />
            手动添加一位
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
                  <CharacterForm
                    value={candidate}
                    onChange={(next) => updateCandidate(candidate.id, next)}
                    onReplacePortrait={onReplacePortrait}
                    others={draft.candidates.filter((item) => item.id !== candidate.id)}
                  />
                  <button type="button" className="wf-btn wf-btn-line wf-btn-sm" onClick={() => setEditingId(null)}>
                    完成编辑
                  </button>
                </div>
              ) : (
                <>
                  <CharacterAvatar name={candidate.name} portraitUrl={candidate.portraitUrl} />
                  <div className="wf-card-body">
                    <div className="wf-card-name">{candidate.name.trim() || '未命名角色'}</div>
                    <div className="wf-card-role">
                      {candidate.appearance.trim() || '外貌词待补充'}
                    </div>
                    <p className="wf-card-line">
                      {candidate.background.trim() || candidate.notes.trim() || '身份背景与补充信息待填写。'}
                    </p>
                  </div>
                  <div className="wf-card-act">
                    <button type="button" onClick={() => setEditingId(candidate.id)}>
                      编辑角色卡
                    </button>
                    <button type="button" onClick={() => replaceOne(candidate.id)}>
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
          角色关系<i>Relations</i>
        </h2>
        <p className="wf-hint">在卡片编辑器中可为已选入的角色之间建立关系说明。</p>
        <RedThreadGraph
          nodes={selectedCharacters.map((character) => ({ id: character.id, label: character.name.trim() || '未命名' }))}
          edges={edges.length > 0 ? edges : fallbackEdges}
          empty="选入角色后，这里会显示他们之间的关系连线。"
        />
      </div>
    </>
  );
}
