import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { exportBackup, importBackup } from '../../data/backup';
import { removeOrphanMedia } from '../../data/dataMaintenance';
import { recompressStoredMedia } from '../../services/media/imageStorage';
import { defaultAiEndpoint, readAiEndpoint, readLoadingTheme, readTheme, writeAiEndpoint, writeLoadingTheme, writeTheme, type AiEndpointSetting } from '../../data/settingsRepository';
import { applyTheme, defaultTheme, type AppTheme } from '../../services/theme/theme';
import { loadingThemeCatalog, type LoadingThemeId } from '../loading/loadingThemes';

const PRIMARY_KEY = 'ai.text.primary';
const BACKUP_KEY = 'ai.text.backup';

function SettingSection({ number, code, title, description, children }: { number: string; code: string; title: string; description: string; children: React.ReactNode }) {
  return <section className="settings-section"><div className="settings-section-head"><span className="settings-section-no">{number} / {code}</span><h2>{title}</h2><p>{description}</p><div className="settings-section-en">Fig.{number} — {code.replace(/_/g, ' ')}</div></div><div>{children}</div></section>;
}

function endpointUrl(baseUrl: string) { return `${baseUrl.replace(/\/+$/, '')}/models`; }

function ThemeColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="theme-color-field"><span>{label}</span><div><input type="color" value={value} onChange={(event) => onChange(event.target.value)} /><code>{value.toUpperCase()}</code></div></label>;
}

async function fetchModels(endpoint: AiEndpointSetting): Promise<string[]> {
  if (!endpoint.baseUrl.trim()) throw new Error('请先填写 API Base URL。');
  const response = await fetch(endpointUrl(endpoint.baseUrl), { headers: endpoint.apiKey.trim() ? { Authorization: `Bearer ${endpoint.apiKey.trim()}` } : undefined });
  if (!response.ok) throw new Error(`模型列表请求失败（${response.status}）。`);
  const payload = await response.json() as { data?: Array<{ id?: string }>; models?: Array<{ id?: string } | string> };
  const rows = payload.data ?? payload.models ?? [];
  const models = rows.map((item) => typeof item === 'string' ? item : item.id ?? '').filter(Boolean);
  if (!models.length) throw new Error('接口没有返回可用模型。');
  return [...new Set(models)].sort();
}

function EndpointCard({ label, value, onChange, onNotice }: { label: string; value: AiEndpointSetting; onChange: (value: AiEndpointSetting) => void; onNotice: (message: string) => void }) {
  const [loadingModels, setLoadingModels] = useState(false);
  const update = (patch: Partial<AiEndpointSetting>) => onChange({ ...value, ...patch });
  async function refreshModels() {
    setLoadingModels(true);
    try { const models = await fetchModels(value); onChange({ ...value, models, modelId: models.includes(value.modelId) ? value.modelId : models[0] }); onNotice(`${label}已获取 ${models.length} 个模型。`); }
    catch (error) { onNotice(error instanceof Error ? error.message : '获取模型列表失败。'); }
    finally { setLoadingModels(false); }
  }
  return <div className="endpoint-card"><div className="endpoint-heading"><div><span className="endpoint-kicker">{label}</span><h3>{label === '主 API' ? 'Primary text endpoint' : 'Fallback text endpoint'}</h3></div><span className="endpoint-status">{value.modelId ? 'READY' : 'NOT CONFIGURED'}</span></div><div className="settings-field-grid">
    <label className="settings-field"><span>Provider</span><input value={value.provider} onChange={(event) => update({ provider: event.target.value })} placeholder="OpenAI-compatible" /></label>
    <label className="settings-field settings-field-wide"><span>API BASE URL</span><input type="url" value={value.baseUrl} onChange={(event) => update({ baseUrl: event.target.value })} placeholder="https://api.example.com/v1" /></label>
    <label className="settings-field settings-field-wide"><span>API KEY / LOCAL DEVICE STORAGE</span><input type="password" value={value.apiKey} onChange={(event) => update({ apiKey: event.target.value })} placeholder="不会显示在页面中" /></label>
    <label className="settings-field settings-field-wide"><span>MODEL / FROM {endpointUrl(value.baseUrl || '…')}</span><select value={value.modelId} onChange={(event) => update({ modelId: event.target.value })} disabled={!value.models.length}><option value="">先获取模型列表</option>{value.models.map((model) => <option value={model} key={model}>{model}</option>)}</select></label>
  </div><div className="endpoint-actions"><button type="button" className="settings-button settings-button-accent" onClick={() => void refreshModels()} disabled={loadingModels}>{loadingModels ? '正在获取…' : '从 /models 获取模型'}</button><span>模型名称不可手动输入</span></div></div>;
}

export function SettingsPage() {
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false); const [notice, setNotice] = useState(''); const [settingsLoaded, setSettingsLoaded] = useState(false); const [themeLoaded, setThemeLoaded] = useState(false);
  const [primary, setPrimary] = useState<AiEndpointSetting>(defaultAiEndpoint); const [backup, setBackup] = useState<AiEndpointSetting>(defaultAiEndpoint);
  const [theme, setTheme] = useState<AppTheme>(defaultTheme);
  const [loadingTheme, setLoadingTheme] = useState<LoadingThemeId>('quantum-001');
  useEffect(() => { void Promise.all([readAiEndpoint(PRIMARY_KEY), readAiEndpoint(BACKUP_KEY), readTheme(), readLoadingTheme()]).then(([main, fallback, savedTheme, savedLoading]) => { setPrimary(main); setBackup(fallback); setTheme(applyTheme(savedTheme)); setLoadingTheme(savedLoading); setSettingsLoaded(true); setThemeLoaded(true); }); }, []);
  useEffect(() => { if (settingsLoaded) void writeAiEndpoint(PRIMARY_KEY, primary); }, [primary, settingsLoaded]); useEffect(() => { if (settingsLoaded) void writeAiEndpoint(BACKUP_KEY, backup); }, [backup, settingsLoaded]);
  useEffect(() => { if (themeLoaded) { const next = applyTheme(theme); void writeTheme(next); } }, [theme, themeLoaded]);
  function updateTheme(patch: Partial<AppTheme>) { setTheme((current) => ({ ...current, ...patch })); }
  async function downloadBackup() { setBusy(true); setNotice(''); try { const blob = await exportBackup(); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'K-minus-t-backup.json'; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 60_000); setNotice('备份已生成。请妥善保存，文件包含完整本地数据。'); } catch (error) { setNotice(error instanceof Error ? error.message : '导出失败。'); } finally { setBusy(false); } }
  async function restoreBackup(file?: File) { if (!file) return; setBusy(true); setNotice(''); try { const confirmed = window.confirm('导入备份会替换当前全部本地数据，是否继续？'); if (!confirmed) return; await importBackup(file, { replaceExisting: true }); setNotice('导入完成。请刷新页面查看数据。'); } catch (error) { setNotice(error instanceof Error ? error.message : '导入失败。'); } finally { setBusy(false); if (fileInput.current) fileInput.current.value = ''; } }
  async function cleanMedia() {
    setBusy(true);
    setNotice('');
    try {
      const orphans = await removeOrphanMedia();
      const squeezed = await recompressStoredMedia();
      setNotice(`已彻底删除 ${orphans} 张未引用图片，并压缩 ${squeezed} 张仍在使用的图片。`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : '清理失败。');
    } finally {
      setBusy(false);
    }
  }
  return <main className="settings-v3-page"><div className="settings-bg-orb settings-bg-orb-one" aria-hidden="true" /><div className="settings-bg-orb settings-bg-orb-two" aria-hidden="true" /><svg className="settings-deco" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><line x1="-50" y1="780" x2="1050" y2="210" /><line x1="180" y1="-20" x2="180" y2="1020" className="settings-deco-accent" strokeDasharray="6 6" /><path d="M -80 260 Q 420 120 1080 540" /><circle cx="820" cy="240" r="140" /></svg><svg className="settings-thread-layer" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><path className="settings-thread-shadow" d="M820 104 Q520 380 180 626 Q520 808 910 752" /><path className="settings-thread-red" d="M820 104 Q520 380 180 626 Q520 808 910 752" /><path className="settings-thread-highlight" d="M820 104 Q520 380 180 626 Q520 808 910 752" /><g className="settings-star-mark settings-star-red" transform="translate(820 104) scale(1.35)"><path d="M0-12 2.2-2.2 12 0 2.2 2.2 0 12-2.2 2.2-12 0-2.2-2.2Z" /></g><g className="settings-star-mark settings-star-ink" transform="translate(180 626) scale(1)"><path d="M0-12 2.2-2.2 12 0 2.2 2.2 0 12-2.2 2.2-12 0-2.2-2.2Z" /></g><g className="settings-star-mark settings-star-red" transform="translate(910 752) scale(.82)"><path d="M0-12 2.2-2.2 12 0 2.2 2.2 0 12-2.2 2.2-12 0-2.2-2.2Z" /></g></svg><div className="settings-giant-type" aria-hidden="true">Preferences</div>
    <header className="settings-topbar"><button className="settings-back" type="button" onClick={() => navigate('/')}>返回大厅</button><div className="settings-clock"><b>{new Date().toLocaleTimeString('zh-CN', { hour12: false })}</b><span>SYSTEM // PREFERENCES</span></div></header>
    <div className="settings-container"><div className="settings-strip"><span>ARCHIVE // CONFIG_MATRIX_V1</span><span className="settings-barcode" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span><span>LOCAL DEVICE // PRIVATE</span></div><section className="settings-hero"><span className="settings-corner settings-corner-tl" /><span className="settings-corner settings-corner-br" /><div className="settings-hero-title"><span>SYS-00</span><h1>系统设定</h1><em>Preferences &amp; Theme</em></div><p>所有配置与世界记忆均保存在当前设备本地。<br />在这里调整系统连接与数据边界。</p></section>
      <SettingSection number="01" code="AESTHETICS" title="外观与主题" description="主界面、设置页和后续网页共用这组三色主题 token。加载页单独选择，不会被世界桌面皮肤带走。"><div className="theme-editor"><ThemeColorField label="底色 / PAPER" value={theme.paper} onChange={(paper) => updateTheme({ paper })} /><ThemeColorField label="强调色 / ACCENT" value={theme.accent} onChange={(accent) => updateTheme({ accent })} /><ThemeColorField label="字色 / INK" value={theme.ink} onChange={(ink) => updateTheme({ ink })} /><button type="button" className="settings-button" onClick={() => setTheme(applyTheme(defaultTheme))}>恢复默认主题</button></div><div className="loading-theme-picker" role="group" aria-label="加载页"><span className="loading-theme-kicker">加载页 / BOOT SCREEN</span><p>与世界桌面无关。新皮肤加入注册表后会出现在这里。</p><div className="loading-theme-list">{(Object.keys(loadingThemeCatalog) as LoadingThemeId[]).map((id) => <button type="button" key={id} aria-pressed={loadingTheme === id} className={loadingTheme === id ? 'is-on' : ''} onClick={() => { setLoadingTheme(id); void writeLoadingTheme(id); }}><b>{loadingThemeCatalog[id].label}</b><i>{loadingThemeCatalog[id].latin}</i></button>)}</div></div></SettingSection>
      <SettingSection number="02" code="INTELLIGENCE" title="AI 接口与密钥" description="主 API 失败时自动尝试备用 API。密钥仅保存在当前设备本地，不提供模型名称自由输入。"><div className="endpoint-stack"><EndpointCard label="主 API" value={primary} onChange={setPrimary} onNotice={setNotice} /><EndpointCard label="备用 API" value={backup} onChange={setBackup} onNotice={setNotice} /></div></SettingSection>
      <SettingSection number="03" code="EXTENSIONS" title="扩展接口" description="为图片识别和云端推送保留独立边界，不与普通文字聊天配置混用。"><div className="extension-list"><div><b>图片识别 Provider</b><span>预留接口，后续用于图片理解与识别。</span><em>NOT CONNECTED</em></div><div><b>云端推送 Provider</b><span>预留接口，后续用于主动消息与系统推送。</span><em>NOT CONNECTED</em></div></div></SettingSection>
      <SettingSection number="04" code="BACKUP" title="本地数据与备份" description="建议定期导出 JSON 备份。导入备份会替换当前全部本地业务数据。"><div className="settings-actions"><button type="button" className="settings-button settings-button-accent" disabled={busy} onClick={() => void downloadBackup()}>导出全部备份</button><button type="button" className="settings-button" disabled={busy} onClick={() => fileInput.current?.click()}>从备份恢复</button><button type="button" className="settings-button" disabled={busy} onClick={() => void cleanMedia()}>删除未引用图片并压缩已存图</button><button type="button" className="settings-button settings-button-reserved" disabled>GitHub 仓库同步（预留）<span>接口待定</span></button><input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(event) => void restoreBackup(event.target.files?.[0])} /></div>{notice && <p className="settings-notice" role="status">{notice}</p>}</SettingSection>
    </div></main>;
}
