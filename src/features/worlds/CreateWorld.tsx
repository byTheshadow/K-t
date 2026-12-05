import { useEffect, useState } from 'react';
import type { DraftSource, WorldGenerationMode } from './worldGeneration';

type Field = { label: string; english: string; value: string; source: DraftSource; required?: boolean };
type Candidate = { id: string; name: string; profile: string; selected: boolean };
const sourceLabels: Record<DraftSource, string> = { user: '用户输入', system: 'AI 补全', edited: '用户修改' };
const fields: Field[] = [
  { label: '背景', english: 'Premise', value: '一座被潮汐重新划分边界的临海城。人们用旧地图交换记忆，用灯塔确认彼此还在同一片世界里。', source: 'system', required: true },
  { label: '时代', english: 'Era', value: '近未来的海岸都市。城市没有被摧毁，只是逐渐学会把变化当作日常。', source: 'edited' },
  { label: '地点 / 空间', english: 'Places', value: '港区、潮汐档案馆、沿海高架与一座不再指向陆地的旧灯塔。', source: 'system' },
  { label: '氛围', english: 'Mood', value: '潮湿、低照度、旧纸张，很多话只说一半，剩下的由潮声说完。', source: 'system' },
  { label: '运行规则', english: 'Rules', value: '潮汐档案不会被真正删除；写下真名的信一定会被收到。', source: 'system' },
  { label: '故事线索', english: 'Threads', value: '一张不存在于现行地图上的旧海图，正在不同的人手里出现。', source: 'system' },
];
const initialCandidates: Candidate[] = [
  { id: 'a', name: '林澈', profile: '潮汐档案馆的夜班修复师。相信被删去的记录仍然会以别的方式回来。', selected: true },
  { id: 'b', name: '伊诺', profile: '沿海高架的维护员，熟悉城市每一处会在雾里改变方向的入口。', selected: false },
  { id: 'c', name: '未命名候选', profile: '与旧灯塔有关的人。身份、目标和与世界规则的联系待补全。', selected: false },
];
function SourceTag({ source }: { source: DraftSource }) { return <span className={'prototype-source prototype-source-' + source}><i />{sourceLabels[source]}</span>; }
function DirectionDiagram({ mode }: { mode: 'world' | 'character' }) {
  return <svg className="prototype-direction-svg" viewBox="0 0 300 170" aria-hidden="true"><defs><pattern id={'dir-' + mode} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V6" stroke="var(--ink)" strokeWidth="1.2" /></pattern></defs>
    {mode === 'world' ? <><path className="prototype-draw-line" d="M0 27H300M-8 151L306 113M-8 65L306 77" stroke="var(--ink)" /><path className="prototype-draw-line" d="M44 49H166L150 103H28Z" fill={'url(#dir-' + mode + ')'} stroke="var(--ink)" /><path className="prototype-draw-line" d="M184 72H278L264 131H168Z" fill="var(--ink)" /><circle className="prototype-pulse-point" cx="77" cy="80" r="5" fill="var(--ink)" /><circle className="prototype-pulse-point" cx="206" cy="100" r="5" fill="var(--paper)" stroke="var(--ink)" /><circle className="prototype-pulse-point" cx="246" cy="117" r="5" fill="var(--ink)" /></> : <><path className="prototype-draw-line" d="M145 32V140M52 86H260" stroke="var(--ink)" /><circle className="prototype-pulse-point" cx="78" cy="74" r="9" fill="var(--ink)" /><circle className="prototype-pulse-point" cx="216" cy="62" r="9" fill="var(--ink)" /><circle className="prototype-pulse-point" cx="144" cy="117" r="9" fill="var(--paper)" stroke="var(--ink)" /><path className="prototype-draw-line" d="M78 74L216 62L144 117Z" fill="none" stroke="var(--accent)" strokeWidth="2" /><path className="prototype-draw-line" d="M20 147H280" stroke="var(--ink-muted)" strokeDasharray="3 5" /></>}<text x="8" y="164" fontFamily="var(--font-display)" fontSize="10" fill="var(--ink-muted)">{mode === 'world' ? '从一个世界种子开始' : '从一组角色关系开始'}</text></svg>;
}

function AmbientField() {
  return <div className="prototype-ambient" aria-hidden="true">
    <svg className="prototype-ambient-lines" viewBox="0 0 1200 900" preserveAspectRatio="none">
      <g className="prototype-ambient-geometry">
        <polygon className="prototype-plane-shape" points="120,160 360,112 318,250 82,286" />
        <polygon className="prototype-plane-shape prototype-plane-shape-dark" points="820,210 1080,150 1040,310 780,350" />
        <path className="prototype-geometry-line" d="M42 410L1130 338" />
        <path className="prototype-geometry-line prototype-geometry-line-accent" d="M90 520L1090 438" />
        <path className="prototype-geometry-line" d="M260 36L530 820M570 12L830 760" />
        <circle className="prototype-geometry-point" cx="274" cy="222" r="7" />
        <circle className="prototype-geometry-point prototype-geometry-point-hollow" cx="876" cy="280" r="7" />
        <circle className="prototype-geometry-point" cx="710" cy="620" r="5" />
        <g className="prototype-rings"><circle cx="1010" cy="680" r="72" /><circle cx="1010" cy="680" r="116" /><circle cx="1010" cy="680" r="160" /></g>
      </g>
      <path className="prototype-ambient-wave" d="M-80 210C190 100 380 310 660 190S1030 110 1280 250" />
      <path className="prototype-ambient-wave prototype-ambient-wave-delayed" d="M-80 650C220 520 420 760 720 610S1040 520 1280 690" />
      <path className="prototype-ambient-route" d="M80 790C260 620 430 700 570 500S870 170 1160 90" />
      <path className="prototype-ambient-route prototype-ambient-route-accent" d="M120 120C300 260 420 140 650 320S940 530 1140 430" />
    </svg>
    {Array.from({ length: 12 }, (_, index) => <i key={index} className="prototype-ambient-star" />)}
  </div>;
}

export function CreateWorld({ onCancel }: { onCancel: () => void }) {
  const [mode, setMode] = useState<WorldGenerationMode>('characters-to-world');
  const [seed, setSeed] = useState('两个彼此不愿承认已经认识很久的人，在海边城市寻找一张旧海图。');
  const [draftFields, setDraftFields] = useState(fields);
  const [candidates, setCandidates] = useState(initialCandidates);
  const [section, setSection] = useState<'entry' | 'world' | 'characters' | 'identity'>('entry');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('草案尚未确认，不会保存为正式世界。');
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => { const timer = window.setInterval(() => setClock(new Date()), 1000); return () => window.clearInterval(timer); }, []);
  function updateField(index: number, value: string) { setDraftFields((current) => current.map((field, i) => i === index ? { ...field, value, source: 'edited' } : field)); }
  function regenerate(label: string) { setBusy(true); setNotice('正在只重生成「' + label + '」，其他区块保持不变。'); window.setTimeout(() => { setBusy(false); setDraftFields((current) => current.map((field) => field.label === label ? { ...field, value: field.value + '（新的候选方向，待确认）', source: 'system' } : field)); setNotice('「' + label + '」已更新，仍需要你确认。'); }, 900); }
  function generate() { setBusy(true); setSection('world'); setNotice('正在根据当前种子生成草案…'); window.setTimeout(() => { setBusy(false); setNotice('草案已更新。用户内容与 AI 补全仍可逐项编辑。'); }, 1200); }
  function choose(candidate: Candidate) { setCandidates((current) => current.map((item) => item.id === candidate.id ? { ...item, selected: !item.selected } : item)); }
  const sectionIndex = section === 'entry' ? '00' : section === 'world' ? '01' : section === 'characters' ? '02' : '03';
  const sectionName = section === 'entry' ? '新的世界' : section === 'world' ? '世界设定' : section === 'characters' ? '角色候选' : '你的身份';
  const sectionEn = section === 'entry' ? 'A New World' : section === 'world' ? 'The Setting' : section === 'characters' ? 'The Cast' : 'Who You Are';
  return <main className={'world-prototype-page' + (busy ? ' is-generating' : '')}>
    <AmbientField />
    <header className="prototype-top"><div className="prototype-brand"><b>意识之海</b><i>sea of consciousness</i></div><div className="prototype-clock"><b>{clock.toLocaleTimeString('zh-CN', { hour12: false })}</b><span>草案 <em>本地暂存</em></span></div></header>
    <nav className="prototype-rail" aria-label="世界生成阶段">{['起点','世界','角色','身份'].map((label, index) => { const key = ['entry','world','characters','identity'][index] as typeof section; return <button key={label} type="button" className={section === key ? 'is-current' : section !== 'entry' && index === 0 ? 'is-done' : ''} onClick={() => setSection(key)}><i /><span>{label}</span><small>0{index + 1}</small></button>; })}</nav>
    <div className="prototype-stage"><section className="prototype-main">
      <header className="prototype-section-head"><span className="prototype-outline-number">{sectionIndex}</span><p>{section === 'entry' ? '开始之前' : '第 ' + sectionIndex + ' 步 / 世界草案'}</p><h1>{sectionName}</h1><i>{sectionEn}</i></header>
      <div className={'prototype-task ' + (notice.includes('更新') ? 'is-ok' : '')} role="status"><span className="task-mark" /><div><span>这一步要做的</span><strong>{section === 'entry' ? '选一个起点' : section === 'world' ? '写一句背景，或逐项决定 AI 的提议' : section === 'characters' ? '选择、编辑或换掉候选角色' : '决定你是谁，或者先跳过'}</strong><small>{section === 'entry' ? '先有世界，还是先有人？两边最后都会得到完整的世界。' : notice}</small></div><b>{section === 'entry' ? '待选择' : '可继续'}</b><i className="prototype-task-scan" /></div>
      <dl className="prototype-give"><div><dt>你需要提供</dt><dd>{section === 'entry' ? '一个方向' : mode === 'world-to-characters' ? '世界种子或一句背景' : '一位或几位角色种子'}</dd></div><div><dt>AI 会生成</dt><dd>{section === 'entry' ? '按方向决定先生成什么' : '补全共享世界内容，并提出候选角色'}</dd></div></dl>
      {section === 'entry' && <div className="prototype-entry"><p className="prototype-lead">从一个起点写下你已经知道的部分，其余内容可以让 AI 提出候选，之后仍由你决定。</p><div className="prototype-directions" role="radiogroup" aria-label="生成方向">
        <button className={mode === 'world-to-characters' ? 'is-selected' : ''} type="button" onClick={() => setMode('world-to-characters')}><div className="direction-head"><span>No-A</span><b>{mode === 'world-to-characters' ? '已选择' : '世界先'}</b></div><DirectionDiagram mode="world" /><p className="direction-sequence">先写下世界，角色随后出现</p><h2>世界生成角色<i>World first, then its people</i></h2><p className="direction-copy">你描述一个地方、一个时代、几条规则。AI 提出住在这里的角色，由你挑选、改写或换掉。</p><dl><div><dt>你提供</dt><dd>一句背景<br /><small>其余内容可留空</small></dd></div><div><dt><span className="prototype-ai-mark" aria-hidden="true" />AI 生成</dt><dd>世界补全<br />候选角色与关系</dd></div></dl><span className="direction-pick" /></button>
        <button className={mode === 'characters-to-world' ? 'is-selected' : ''} type="button" onClick={() => setMode('characters-to-world')}><div className="direction-head"><span>No-B</span><b>{mode === 'characters-to-world' ? '已选择' : '角色先'}</b></div><DirectionDiagram mode="character" /><p className="direction-sequence">先放入角色，世界从关系中展开</p><h2>角色生成世界<i>People first, the world grows between them</i></h2><p className="direction-copy">你放进一位或几位角色作为种子。他们的身份、心事和彼此的牵连，决定世界的地点、规则和线索。</p><dl><div><dt>你提供</dt><dd>一位或几位角色<br /><small>只写姓名也能继续</small></dd></div><div><dt><span className="prototype-ai-mark" aria-hidden="true" />AI 生成</dt><dd>从角色推断的世界<br />补全角色资料</dd></div></dl><span className="direction-pick" /></button>
      </div><div className="prototype-seed-box"><label>世界种子 / 角色种子</label><small>可以只写一点，未知内容交给 AI 提出候选。</small><textarea value={seed} onChange={(event) => setSeed(event.target.value)} rows={4} /><div className="prototype-actions"><button className="prototype-ai-button" type="button" onClick={generate}>{busy ? '正在想…' : 'AI 根据当前种子生成草案'}</button><span>确认前不会保存正式世界</span></div></div></div>}
      {section === 'world' && <div className="prototype-world-editor"><p className="prototype-lead">世界设定是后续 AI 生成时使用的<strong>共享世界背景</strong>。角色私有记忆、世界书和知识库不会自动写入这里。</p><div className="prototype-editor-grid"><nav className="prototype-field-nav">{draftFields.map((field, index) => <button key={field.label} className={index === 0 ? 'is-active' : ''} type="button"><span>0{index + 1}</span><b>{field.label}</b><small>{field.source === 'system' ? 'AI 补全' : field.source === 'edited' ? '已修改' : '用户输入'}</small></button>)}</nav><div className="prototype-editor-fields">{draftFields.map((field, index) => <article key={field.label}><div><b>0{index + 1} / 06</b><label>{field.label}<i>{field.english}</i></label><SourceTag source={field.source} /></div><textarea value={field.value} onChange={(event) => updateField(index, event.target.value)} rows={index === 0 ? 5 : 3} /><div className="prototype-field-actions"><span>{field.required ? '影响世界运行 · 必填' : '可留空'}</span><button type="button" onClick={() => regenerate(field.label)} disabled={busy}>AI {busy ? '生成中' : 'AI 提议 / 换一个'}</button></div></article>)}</div></div></div>}
      {section === 'characters' && <div className="prototype-character-editor"><p className="prototype-lead">这些角色只是<strong>候选</strong>，不会自动正式加入世界。你可以选择、编辑、删除或单独重新生成。</p><div className="prototype-candidate-grid">{candidates.map((candidate, index) => <article className={candidate.selected ? 'is-selected' : ''} key={candidate.id}><header><span>0{index + 1}</span><b>{candidate.selected ? '已选择' : '候选角色'}</b><SourceTag source="system" /></header><div className="candidate-name"><input value={candidate.name} onChange={(event) => setCandidates((items) => items.map((item) => item.id === candidate.id ? { ...item, name: event.target.value } : item))} /><input type="checkbox" checked={candidate.selected} onChange={() => choose(candidate)} /></div><textarea value={candidate.profile} onChange={(event) => setCandidates((items) => items.map((item) => item.id === candidate.id ? { ...item, profile: event.target.value } : item))} rows={4} /><footer><button type="button" onClick={() => choose(candidate)}>{candidate.selected ? '取消选择' : '选入这个世界'}</button><button type="button" onClick={() => setCandidates((items) => items.filter((item) => item.id !== candidate.id))}>删除</button><button type="button" onClick={() => regenerate('候选角色')}>重新生成</button></footer></article>)}</div><button className="prototype-add-candidate" type="button" onClick={() => setCandidates((items) => [...items, { id: 'new-' + items.length, name: '新候选角色', profile: '由你继续编辑；与世界规则的联系待确认。', selected: false }])}><span className="prototype-add-mark" aria-hidden="true" />添加一个候选角色</button></div>}
      {section === 'identity' && <div className="prototype-identity"><p className="prototype-lead">用户身份可以最后填写。此入口只表达产品边界，具体填写步骤仍然<strong>待确认</strong>。</p><div className="prototype-identity-box"><span>?</span><div><h2>我的身份</h2><p>可以先保持默认，进入世界后再定；也可以在正式确认前补全。</p><button type="button" onClick={() => setNotice('身份填写位置仍待视觉原型共同确认。')}>标记为待确认</button></div></div></div>}
      <footer className="prototype-footer prototype-dock"><span><i />{notice}</span><div><button className="prototype-back" type="button" onClick={onCancel}>返回大厅</button><button className="prototype-next" type="button" onClick={() => section === 'entry' ? generate() : setNotice('确认入口仅用于展示边界；正式保存流程待共同确认。')}>{section === 'entry' ? '从这里开始' : '确认草案'} <b className="prototype-arrow" aria-hidden="true" /></button></div></footer>
    </section></div>
  </main>;
}
