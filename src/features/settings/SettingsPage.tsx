import { useRef, useState } from 'react';
import { exportBackup, importBackup } from '../../data/backup';
import { removeOrphanMedia } from '../../data/dataMaintenance';

export function SettingsPage() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  async function downloadBackup() {
    setBusy(true); setNotice('');
    try {
      const blob = await exportBackup();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'K-minus-t-backup.json';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setNotice('备份已生成。请妥善保存，文件包含完整本地数据。');
    } catch (error) { setNotice(error instanceof Error ? error.message : '导出失败。'); }
    finally { setBusy(false); }
  }
  async function restoreBackup(file?: File) {
    if (!file) return;
    setBusy(true); setNotice('');
    try { await importBackup(file); setNotice('导入完成。请刷新页面查看数据。'); }
    catch (error) { setNotice(error instanceof Error ? error.message : '导入失败。'); }
    finally { setBusy(false); if (fileInput.current) fileInput.current.value = ''; }
  }
  async function cleanMedia() {
    setBusy(true); setNotice('');
    try { setNotice('已清理 ' + await removeOrphanMedia() + ' 张未引用图片。'); }
    catch (error) { setNotice(error instanceof Error ? error.message : '清理失败。'); }
    finally { setBusy(false); }
  }
  return <main className="settings-page"><span className="eyebrow">SYSTEM / PREFERENCES</span><h1>设置</h1>
    <section className="settings-group"><h2>外观</h2><p>全局界面和各世界主题设置将在后续步骤接入。</p><button disabled>管理主题 <span>稍后开放</span></button></section>
    <section className="settings-group"><h2>本地数据</h2><p>世界与媒体保存在当前浏览器的本地数据库中。导入备份会替换当前全部本地数据。</p>
      <button disabled={busy} onClick={() => void downloadBackup()}>导出备份</button>
      <button disabled={busy} onClick={() => fileInput.current?.click()}>导入备份</button>
      <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(event) => void restoreBackup(event.target.files?.[0])} />
      <button disabled={busy} onClick={() => void cleanMedia()}>清理未引用图片</button>
      {notice && <p role="status">{notice}</p>}
    </section>
    <section className="settings-group"><h2>AI 连接</h2><p>API Provider 与密钥配置将在聊天接入阶段实现。</p><button disabled>配置 Provider <span>稍后开放</span></button></section>
  </main>;
}
