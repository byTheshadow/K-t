import { useState } from 'react';
import { SvgIcon } from '../../components/SvgIcon';
import type { DraftSource, WorldGenerationMode } from './worldGeneration';

type Field = { label: string; value: string; source: DraftSource };
type Candidate = { id: string; name: string; profile: string; selected: boolean };

const labels: Record<DraftSource, string> = { user: '用户输入', system: '系统补全', edited: '用户修改' };
const initialFields: Field[] = [
  { label: '世界名称', value: '潮汐线以北', source: 'system' },
  { label: '世界概述', value: '一座被潮汐重新划分边界的临海城。人们用旧地图交换记忆，用灯塔确认彼此还在同一片世界里。', source: 'system' },
  { label: '背景与时代', value: '近未来的海岸都市。城市没有被摧毁，只是逐渐学会把变化当作日常。', source: 'edited' },
  { label: '环境与空间', value: '港区、潮汐档案馆、沿海高架与一座不再指向陆地的旧灯塔。', source: 'system' },
  { label: '关系情境', value: '两个人都在寻找同一张不存在于现行地图上的旧海图。', source: 'system' },
  { label: '时间设定', value: '现实时间流速；每次潮汐被视为一个可记忆的章节。自定义日历：待确认。', source: 'system' },
];
const initialCandidates: Candidate[] = [
  { id: 'a', name: '林澈', profile: '潮汐档案馆的夜班修复师。相信被删去的记录仍然会以别的方式回来。', selected: true },
  { id: 'b', name: '伊诺', profile: '沿海高架的维护员，熟悉城市每一处会在雾里改变方向的入口。', selected: false },
  { id: 'c', name: '未命名候选', profile: '与旧灯塔有关的人。身份、目标和与世界规则的联系待补全。', selected: false },
];

function SourceTag({ source }: { source: DraftSource }) {
  return <span className={`draft-source draft-source-${source}`}><i />{labels[source]}</span>;
}
function Glyph() {
  return <svg className="world-generation-glyph" viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r="52" /><path d="M16 90c22-20 37-20 62 0s40 20 66 0M26 58c18 14 37 14 54 0s37-14 54 0M80 28v104M45 42c18 22 18 54 0 76M115 42c-18 22-18 54 0 76" /><circle cx="80" cy="80" r="4" className="world-generation-glyph-core" /></svg>;
}

export function CreateWorld({ onCancel }: { onCancel: () => void }) {
  const [mode, setMode] = useState<WorldGenerationMode>('characters-to-world');
  const [seed, setSeed] = useState('两个彼此不愿承认已经认识很久的人，在海边城市寻找一张旧海图。');
  const [fields, setFields] = useState(initialFields);
  const [candidates, setCandidates] = useState(initialCandidates);
  const [tab, setTab] = useState('world');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('这是可编辑草案；确认前不会写入正式世界。');

  function updateField(index: number, value: string) {
    setFields((current) => current.map((field, i) => i === index ? { ...field, value, source: 'edited' } : field));
  }
  function regenerate(label: string) {
    setBusy(true); setNotice(`正在只重生成「${label}」区块，其余草案保持不变。`);
    window.setTimeout(() => {
      setBusy(false);
      setFields((current) => current.map((field) => field.label === label ? { ...field, value: `${field.value}（新的候选方向，待确认）`, source: 'system' } : field));
      setNotice(`「${label}」已生成新的候选版本，仍需你确认。`);
    }, 420);
  }
  function runGeneration() {
    setBusy(true); setNotice('正在根据当前种子生成草案…');
    window.setTimeout(() => { setBusy(false); setNotice('草案已更新，所有内容仍可编辑。'); }, 420);
  }

  return <main className="world-generation-page">
    <div className="world-generation-bg" aria-hidden="true"><Glyph /><span>GENERATIVE<br />WORLD STUDY</span></div>
    <header className="generation-header"><button className="text-back" onClick={onCancel}><SvgIcon name="back" />返回世界大厅</button><div className="generation-header-meta"><span>WORLD / DRAFT 01</span><span>LOCAL ONLY</span></div></header>
    <div className="generation-layout">
      <section className="generation-seed-column">
        <div className="generation-kicker"><span>01</span><span>WORLD GENERATION STUDY</span></div>
        <h1>让世界<br /><em>先成为草案</em></h1>
        <p className="generation-lede">从一个世界种子，或几个人的微小线索开始。AI 只提出候选；你决定什么会成为共同背景。</p>
        <fieldset className="generation-modes"><legend>选择生成方向</legend>
          <label className={mode === 'characters-to-world' ? 'is-active' : ''}><input type="radio" checked={mode === 'characters-to-world'} onChange={() => setMode('characters-to-world')} /><span><b>角色 → 世界</b><small>让角色的关系和处境长出共同生活的世界。</small></span><i>01</i></label>
          <label className={mode === 'world-to-characters' ? 'is-active' : ''}><input type="radio" checked={mode === 'world-to-characters'} onChange={() => setMode('world-to-characters')} /><span><b>世界 → 角色</b><small>从世界规则与氛围提出多个可选角色。</small></span><i>02</i></label>
        </fieldset>
        <label className="generation-seed-label"><span>{mode === 'characters-to-world' ? '角色种子 / 多个线索' : '世界种子 / 起点描述'}</span><small>可以只写一点，未知内容交给系统提出候选。</small><textarea value={seed} onChange={(event) => setSeed(event.target.value)} rows={5} /></label>
        {mode === 'characters-to-world' && <div className="seed-chips"><span>角色 01 · 林澈</span><button type="button" onClick={() => setSeed(`${seed} 另一个角色熟悉城市的潮汐入口。`)}>＋ 添加角色种子</button></div>}
        <div className="generation-actions"><button className="generation-primary" type="button" onClick={runGeneration}>{busy ? '生成中…' : '生成 / 更新草案'}<span>↗</span></button><span className="generation-local-note">不会自动保存正式世界</span></div>
        <div className="generation-todo"><span className="todo-dot" />待确认：创建步骤、必填字段、身份填写位置与最终视觉流程</div>
      </section>
      <section className="generation-draft-column" aria-label="世界生成草案">
        <div className="draft-topline"><div><span className="generation-kicker">02 / REVIEWABLE DRAFT</span><h2>世界草案 <em>可编辑</em></h2></div><span className="draft-revision">REV. 03<br />{candidates.filter((candidate) => candidate.selected).length} 个角色已选</span></div>
        <div className="draft-notice"><span className="notice-mark" />{notice}</div>
        <nav className="draft-tabs" aria-label="草案区块"><button className={tab === 'world' ? 'is-active' : ''} onClick={() => setTab('world')}>世界内容</button><button className={tab === 'characters' ? 'is-active' : ''} onClick={() => setTab('characters')}>候选角色 <small>{candidates.length}</small></button><button className={tab === 'identity' ? 'is-active' : ''} onClick={() => setTab('identity')}>我的身份</button><button className={tab === 'visual' ? 'is-active' : ''} onClick={() => setTab('visual')}>视觉线索</button></nav>
        {tab === 'world' && <div className="draft-content"><div className="shared-banner"><span>SHARED WORLD CONTEXT</span><p>以下内容会作为后续 AI 生成时的世界共享背景。角色私有记忆、世界书与知识库不会自动写入这里。</p></div><div className="draft-fields">{fields.map((field, index) => <article className="draft-field" key={field.label}><div className="draft-field-heading"><label htmlFor={`draft-${index}`}>{field.label}</label><SourceTag source={field.source} /></div><textarea id={`draft-${index}`} value={field.value} onChange={(event) => updateField(index, event.target.value)} rows={field.label === '世界概述' || field.label === '背景与时代' ? 4 : 3} /><button type="button" className="regenerate-link" onClick={() => regenerate(field.label)} disabled={busy}>局部重新生成 <span>↗</span></button></article>)}</div><div className="context-grid"><div><b>规则</b><span>不替用户锁定未知设定</span></div><div><b>地点 / 组织 / 事件</b><span>作为世界级线索保存</span></div><div><b>时间设定</b><span>自定义日历：待确认</span></div></div></div>}
        {tab === 'characters' && <div className="draft-content"><div className="shared-banner"><span>CANDIDATE CHARACTERS</span><p>这里的角色只作为候选。选择、编辑或删除都不会直接加入正式世界。</p></div><div className="candidate-list">{candidates.map((candidate, index) => <article className={`candidate-card ${candidate.selected ? 'is-selected' : ''}`} key={candidate.id}><div className="candidate-index">0{index + 1}</div><div className="candidate-main"><div className="candidate-heading"><input type="checkbox" checked={candidate.selected} onChange={() => setCandidates((items) => items.map((item) => item.id === candidate.id ? { ...item, selected: !item.selected } : item))} /><input value={candidate.name} onChange={(event) => setCandidates((items) => items.map((item) => item.id === candidate.id ? { ...item, name: event.target.value } : item))} aria-label="候选角色名称" /><SourceTag source="system" /></div><textarea value={candidate.profile} onChange={(event) => setCandidates((items) => items.map((item) => item.id === candidate.id ? { ...item, profile: event.target.value } : item))} rows={3} /><div className="candidate-actions"><button type="button" onClick={() => setCandidates((items) => items.map((item) => item.id === candidate.id ? { ...item, selected: !item.selected } : item))}>{candidate.selected ? '已选择' : '选择候选'}</button><button type="button" onClick={() => { setCandidates((items) => items.filter((item) => item.id !== candidate.id)); setNotice('候选角色已移除，尚未写入正式世界。'); }}>删除候选</button><button type="button" onClick={() => regenerate('候选角色')}>重新生成</button></div></div></article>)}</div><button className="add-candidate" type="button" onClick={() => setCandidates((items) => [...items, { id: `new-${items.length}`, name: '新候选角色', profile: '由你继续编辑；与世界规则的联系待确认。', selected: false }])}>＋ 添加候选角色</button></div>}
        {tab === 'identity' && <div className="draft-content"><div className="shared-banner"><span>USER IDENTITY / LATER</span><p>用户身份可以最后填写。这里先保留入口，不代表最终创建步骤已经确定。</p></div><article className="identity-placeholder"><div className="identity-orbit">?</div><div><h3>我的身份</h3><p>待确认：身份是在确认世界前填写，还是进入世界后再补全。</p><button type="button" onClick={() => setNotice('身份填写位置仍是待确认项，本版只保留入口。')}>标记为待确认</button></div></article></div>}
        {tab === 'visual' && <div className="draft-content"><div className="shared-banner"><span>VISUAL THREADS</span><p>视觉线索属于生成草案，具体世界主题与形体绑定规则待产品确认。</p></div><div className="visual-grid"><div className="visual-swatch red" /><div className="visual-swatch fog" /><div className="visual-swatch ink" /><div className="visual-clue"><b>潮湿、低照度、旧纸张</b><span>系统提出的氛围候选</span></div></div></div>}
        <footer className="draft-footer"><div><span className="confirm-lock" />确认后才保存正式世界</div><button type="button" className="confirm-draft" onClick={() => setNotice('确认入口仅用于展示边界；正式保存流程待视觉原型共同确认。')}>确认草案 <span>→</span></button></footer>
      </section>
    </div>
  </main>;
}
