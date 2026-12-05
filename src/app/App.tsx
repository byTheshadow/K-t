import { useEffect, useState } from 'react';
import { useNavigate, useLocation, BrowserRouter, Routes, Route } from 'react-router-dom';
import { db } from '../data/db';
import { readTheme } from '../data/settingsRepository';
import { applyTheme } from '../services/theme/theme';
import { WorldHall } from '../features/worlds/WorldHall';
import { CreateWorld } from '../features/worlds/CreateWorld';
import { SettingsPage } from '../features/settings/SettingsPage';
import { LoadingScreen } from '../features/loading/LoadingScreen';
import './app.css';

const MIN_LOADING_MS = 3000;

function waitForMinimumLoadingTime() {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, MIN_LOADING_MS);
  });
}

function LoadingGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [dbError, setDbError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    Promise.allSettled([db.open(), waitForMinimumLoadingTime()]).then(([databaseResult]) => {
      if (!alive) return;
      if (databaseResult.status === 'rejected') {
        console.error('Local database failed to open', databaseResult.reason);
        setDbError(databaseResult.reason instanceof Error ? databaseResult.reason.message : '未知错误');
        return;
      }
      setDbError('');
      setReady(true);
    });
    return () => { alive = false; };
  }, [attempt]);

  if (dbError) return <LoadingScreen themeId="quantum-001" error={dbError} onRetry={() => { db.close(); setDbError(''); setAttempt((value) => value + 1); }} />;
  if (!ready) return <LoadingScreen themeId="quantum-001" />;
  return children;
}

function AppFrame() {
  const navigate = useNavigate();
  const location = useLocation();
  // 世界创建页有自己完整的上缘构图（品牌、时钟、步骤轨道），不再叠加通用页头。
  const isWorldCreation = location.pathname === '/world/new';
  const showUtilityHeader = !['/', '/settings', '/world/new'].includes(location.pathname);
  return <div className={'app-frame' + (isWorldCreation ? ' is-immersive' : '')}>
    {showUtilityHeader && <header className="app-header">
      <button className="wordmark" onClick={() => navigate('/')} aria-label="回到世界大厅">K(−t)</button>
      <div className="header-meta"><span>PRIVATE WORLDS</span><button className="icon-button" onClick={() => navigate('/settings')} aria-label="设置">设置</button></div>
    </header>}
    <Routes>
      <Route path="/" element={<WorldHall />} />
      <Route path="/world/new" element={<CreateWorld onCancel={() => navigate('/')} />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="*" element={<WorldHall />} />
    </Routes>
  </div>;
}

function ThemeSync() {
  useEffect(() => { void readTheme().then(applyTheme); }, []);
  return null;
}

export function App() {
  return <BrowserRouter basename={import.meta.env.BASE_URL}><LoadingGate><ThemeSync /><AppFrame /></LoadingGate></BrowserRouter>;
}
