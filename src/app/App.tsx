import { useEffect, useState } from 'react';
import { useNavigate, useLocation, BrowserRouter, Routes, Route } from 'react-router-dom';
import { db } from '../data/db';
import { readLoadingTheme, readTheme } from '../data/settingsRepository';
import { applyTheme } from '../services/theme/theme';
import { WorldHall } from '../features/worlds/WorldHall';
import { CreateWorld } from '../features/worlds/CreateWorld';
import { WorldDesktop } from '../features/worlds/WorldDesktop';
import { SettingsPage } from '../features/settings/SettingsPage';
import { LoadingScreen } from '../features/loading/LoadingScreen';
import { DEFAULT_LOADING_THEME, readLoadingThemeCache, type LoadingThemeId } from '../features/loading/loadingThemes';
import './app.css';

function LoadingGate({ children }: { children: React.ReactNode }) {
  const [entered, setEntered] = useState(false);
  const [preloaded, setPreloaded] = useState(false);
  const [cinematicDone, setCinematicDone] = useState(false);
  const [dbError, setDbError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [loadingTheme, setLoadingTheme] = useState<LoadingThemeId>(
    () => (typeof window === 'undefined' ? DEFAULT_LOADING_THEME : readLoadingThemeCache()),
  );

  useEffect(() => {
    let alive = true;
    const opened = db.open();
    void opened
      .then(() => readLoadingTheme())
      .then((id) => {
        if (alive) setLoadingTheme(id);
      })
      .catch(() => {
        if (alive) setLoadingTheme(readLoadingThemeCache());
      });
    void opened.then(
      () => {
        if (!alive) return;
        setDbError('');
        setPreloaded(true);
      },
      (reason) => {
        if (!alive) return;
        console.error('Local database failed to open', reason);
        setPreloaded(false);
        setDbError(reason instanceof Error ? reason.message : '未知错误');
      },
    );
    return () => {
      alive = false;
    };
  }, [attempt]);

  useEffect(() => {
    if (preloaded && cinematicDone && !dbError) setEntered(true);
  }, [preloaded, cinematicDone, dbError]);

  const enter = () => {
    if (!preloaded || dbError) return;
    window.setTimeout(() => setEntered(true), 80);
  };

  if (entered && !dbError) return children;
  if (dbError) {
    return (
      <LoadingScreen
        themeId={loadingTheme}
        error={dbError}
        onRetry={() => {
          db.close();
          setDbError('');
          setPreloaded(false);
          setEntered(false);
          setCinematicDone(false);
          setAttempt((value) => value + 1);
        }}
      />
    );
  }
  return (
    <LoadingScreen
      themeId={loadingTheme}
      canSkip={preloaded}
      onSkip={enter}
      onFinished={() => setCinematicDone(true)}
    />
  );
}

function AppFrame() {
  const navigate = useNavigate();
  const location = useLocation();
  const inWorld = location.pathname.startsWith('/world/');
  const showUtilityHeader = !['/', '/settings'].includes(location.pathname) && !inWorld;
  return <div className={'app-frame' + (inWorld ? ' is-immersive' : '')}>
    {showUtilityHeader && <header className="app-header">
      <button className="wordmark" onClick={() => navigate('/')} aria-label="回到世界大厅">K(−t)</button>
      <div className="header-meta"><span>PRIVATE WORLDS</span><button className="icon-button" onClick={() => navigate('/settings')} aria-label="设置">设置</button></div>
    </header>}
    <Routes>
      <Route path="/" element={<WorldHall />} />
      <Route path="/world/new" element={<CreateWorld onCancel={() => navigate('/')} />} />
      <Route path="/world/:worldId" element={<WorldDesktop />} />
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
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL} useTransitions={false}>
      <LoadingGate>
        <ThemeSync />
        <AppFrame />
      </LoadingGate>
    </BrowserRouter>
  );
}
