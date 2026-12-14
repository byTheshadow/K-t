import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { AppInstallRecord, CharacterRecord, WorldIdentity, WorldRecord } from '../../data/db';
import { getWorld, getWorldIdentity, listWorldCharacters, putWorld } from '../../data/worldRepository';
import {
  BUILTIN_APPS,
  catalogEntry,
  clearAppData,
  hideApp,
  installApp,
  listInstalls,
  type BuiltinAppId,
} from '../../data/appInstalls';
import { readTheme } from '../../data/settingsRepository';
import {
  applyTheme,
  applyWorldTheme,
  defaultTheme,
  invertWorldPolarity,
  normalizeWorldTheme,
  type WorldTheme,
} from '../../services/theme/theme';
import { SvgIcon } from '../../components/SvgIcon';
import { VoidDeskCanvas } from './VoidDeskCanvas';
import { WorldStore } from './WorldStore';
import { MessageApp } from '../message/MessageApp';
import '../../styles/world-desktop.css';

type Panel = 'none' | 'library' | 'beautify' | 'settings' | 'app';
type UninstallMode = null | { appId: string; name: string };

type PinDef = {
  id: string;
  cls: string;
  k?: 'skin' | 'info' | 'store' | 'hall' | 'app';
  appId?: string;
  no?: string;
  en?: string;
  title: string[];
  sub: ReactNode;
  left?: boolean;
};

function pad(n: number) {
  return n < 10 ? `0${n}` : String(n);
}

function elapsedClock(from: number) {
  const ms = Math.max(0, Date.now() - from);
  const s = Math.floor(ms / 1000);
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(Math.floor((ms % 1000) / 40))}`;
}

function timeSummary(engine: unknown) {
  if (!engine || typeof engine !== 'object') return '尚未写入时间规则。';
  const calendar = engine as { era?: string; mode?: string; face?: string; speed?: number };
  const face = calendar.face === 'guofeng' ? '古风历' : calendar.face === 'xihuan' ? '西幻历' : calendar.face === 'custom' ? '自拟历' : '公历';
  const mode = calendar.mode === 'sync' ? '与现实同步' : calendar.mode === 'free' ? '只在进入时计时' : '自定义流速';
  return `${calendar.era?.trim() || '未名纪年'} · ${face} · ${mode}${typeof calendar.speed === 'number' ? ` · ×${calendar.speed}` : ''}`;
}

function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  if (Number.isNaN(n)) return 0;
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (r * 299 + g * 587 + b * 114) / 1000;
}

function PinLabel({ pin }: { pin: PinDef }) {
  return (
    <>
      <span className="lbl">
        {pin.no} · {pin.en}
      </span>
      <span className="nm">
        <b>{pin.title[0]}</b>
        <b>{pin.title[1]}</b>
      </span>
      <span className="sub">{pin.sub}</span>
    </>
  );
}

function Pin({ pin, onOpen }: { pin: PinDef; onOpen: (pin: PinDef) => void }) {
  const label = pin.en || pin.title.join('');
  const open = () => onOpen(pin);
  return (
    <div className={`np ${pin.cls}${pin.left ? ' l' : ''}`} data-id={pin.id}>
      <button className="pin" type="button" onClick={open} aria-label={label}>
        <s />
      </button>
      {pin.k ? (
        <button className="tag" type="button" onClick={open} aria-label={label}>
          <PinLabel pin={pin} />
        </button>
      ) : null}
    </div>
  );
}

export function WorldDesktop() {
  const { worldId = '' } = useParams();
  const navigate = useNavigate();
  const stageRef = useRef<HTMLElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [world, setWorld] = useState<WorldRecord | null>(null);
  const [identity, setIdentity] = useState<WorldIdentity | undefined>();
  const [characters, setCharacters] = useState<CharacterRecord[]>([]);
  const [installs, setInstalls] = useState<AppInstallRecord[]>([]);
  const [missing, setMissing] = useState(false);
  const [panel, setPanel] = useState<Panel>('none');
  const [openApp, setOpenApp] = useState<string>('');
  const [uninstall, setUninstall] = useState<UninstallMode>(null);
  const [log, setLog] = useState('> state = void');
  const [logHot, setLogHot] = useState(false);
  const [clock, setClock] = useState('00:00:00:00');
  const [counts, setCounts] = useState({ v: 4, e: 4, f: 1 });

  useEffect(() => {
    let alive = true;
    setPanel('none');
    if (!worldId) {
      setMissing(true);
      return;
    }
    void (async () => {
      const next = await getWorld(worldId);
      if (!alive) return;
      if (!next) {
        setMissing(true);
        setWorld(null);
        return;
      }
      const [nextIdentity, nextCharacters, nextInstalls] = await Promise.all([
        getWorldIdentity(worldId),
        listWorldCharacters(worldId),
        listInstalls(worldId),
      ]);
      if (!alive) return;
      setMissing(false);
      setWorld(next);
      setIdentity(nextIdentity);
      setCharacters(nextCharacters);
      setInstalls(nextInstalls);
      applyWorldTheme(next.theme);
    })();
    return () => {
      alive = false;
      void readTheme().then(applyTheme);
    };
  }, [worldId]);

  useEffect(() => {
    if (!world) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = () => setClock(elapsedClock(world.createdAt));
    tick();
    const id = window.setInterval(tick, reduced ? 1000 : 40);
    return () => window.clearInterval(id);
  }, [world]);

  useEffect(() => {
    const svg = svgRef.current;
    const stage = stageRef.current;
    if (!svg || !stage) return;
    let raf = 0;
    const NS = 'http://www.w3.org/2000/svg';
    function centre(el: Element, box: DOMRect) {
      const r = el.getBoundingClientRect();
      return [r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top] as const;
    }
    const root = stage;
    const layer = svg;
    function draw() {
      const box = root.getBoundingClientRect();
      layer.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
      const pins = [...root.querySelectorAll('.np .pin')];
      const pairs: Array<[Element, Element]> = [];
      if (pins[0] && pins[1]) pairs.push([pins[0], pins[1]]);
      if (pins[1] && pins[2]) pairs.push([pins[1], pins[2]]);
      if (pins[2] && pins[3]) pairs.push([pins[2], pins[3]]);
      if (pins[3] && pins[1]) pairs.push([pins[3], pins[1]]);
      while (layer.childElementCount > 1) layer.lastElementChild?.remove();
      pairs.forEach(([a, b], i) => {
        const A = centre(a, box);
        const B = centre(b, box);
        const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
        const cx = (A[0] + B[0]) / 2;
        const cy = (A[1] + B[1]) / 2 + len * (0.08 + (i % 3) * 0.02);
        const d = `M${A[0].toFixed(1)} ${A[1].toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${B[0].toFixed(1)} ${B[1].toFixed(1)}`;
        const g = document.createElementNS(NS, 'g');
        const mk = (stroke: string, width: string, extra = '') => {
          const p = document.createElementNS(NS, 'path');
          p.setAttribute('d', d);
          p.setAttribute('stroke', stroke);
          p.setAttribute('stroke-width', width);
          if (extra) p.setAttribute('filter', extra);
          g.appendChild(p);
        };
        mk('rgba(0,0,0,.7)', '3', 'url(#void-bl)');
        mk('#7d0f15', '2.8');
        mk('rgba(224,36,43,.7)', '1.1');
        layer.appendChild(g);
      });
      raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [world, installs, panel]);

  function say(text: string, hot = false) {
    setLog(text);
    setLogHot(hot);
  }

  async function onInstall(appId: BuiltinAppId) {
    if (!world) return;
    await installApp(world.id, appId);
    setInstalls(await listInstalls(world.id));
    say(`> 钉入 → ${catalogEntry(appId)?.name ?? appId}`, true);
  }

  async function onHide(appId: string) {
    if (!world) return;
    await hideApp(world.id, appId);
    setInstalls(await listInstalls(world.id));
    setUninstall(null);
    say('> 取钉 · 仅移出桌面 · 数据仍在', true);
  }

  async function onClear(appId: string) {
    if (!world) return;
    await clearAppData(world.id, appId);
    setInstalls(await listInstalls(world.id));
    setUninstall(null);
    say('> 卸装并清空该 App 在本世界的数据', true);
  }

  async function saveTheme(theme: WorldTheme) {
    if (!world) return;
    const next = { ...world, theme, updatedAt: Date.now() };
    await putWorld(next);
    setWorld(next);
    applyWorldTheme(theme);
    say('> 世界主题已写入 · 回大厅会恢复全局主题', true);
  }

  const theme = normalizeWorldTheme(world?.theme ?? defaultTheme);
  const night = luminance(theme.paper) < 128;
  const desktopIcons = installs.filter((item) => item.enabled);
  const pins = useMemo<PinDef[]>(() => {
    const system: PinDef[] = [
      { id: 'K', cls: 'e0', k: 'hall', no: 'No-00', en: 'HALL', title: ['大', '厅'], sub: '意识之海', left: true },
      {
        id: 'A',
        cls: 'eA',
        k: 'skin',
        no: 'No-01',
        en: 'BEAUTIFY',
        title: ['美', '化'],
        sub: (
          <>
            底色 · <em>{night ? '黑' : '白'}</em>
          </>
        ),
      },
      {
        id: 'B',
        cls: 'eB',
        k: 'info',
        no: 'No-02',
        en: 'WORLD INFO',
        title: ['世', '界'],
        sub: (
          <>
            点 <em>{counts.v}</em> · 线 <em>{counts.e}</em> · 面 <em>{counts.f}</em>
          </>
        ),
        left: true,
      },
      {
        id: 'C',
        cls: 'eC',
        k: 'store',
        no: 'No-03',
        en: 'APP STORE',
        title: ['商', '店'],
        sub: (
          <>
            已装入 <em>{desktopIcons.length}</em> / {BUILTIN_APPS.length}
          </>
        ),
      },
    ];
    const extras = desktopIcons
      .filter((item) => item.appId !== 'beautify' && item.appId !== 'settings')
      .map((item, index) => ({
        id: item.id,
        cls: `user u${index}`,
        k: 'app' as const,
        appId: item.appId,
        no: `App-${String(index + 1).padStart(2, '0')}`,
        en: catalogEntry(item.appId)?.latin ?? item.appId,
        title: Array.from(item.displayName).slice(0, 2).concat(['·', '·']).slice(0, 2),
        sub: item.displayName,
        left: index % 2 === 1,
      }));
    return [...system, ...extras];
  }, [counts, desktopIcons, night]);

  useEffect(() => {
    const v = 4 + desktopIcons.filter((item) => item.appId !== 'beautify' && item.appId !== 'settings').length;
    const e = 4;
    setCounts({ v, e, f: Math.max(0, e - v + 1) });
  }, [desktopIcons]);

  if (missing) {
    return (
      <main className="world-desk">
        <p className="desk-missing">这个世界不在本地。可能尚未落盘，或已删除。</p>
        <button type="button" className="desk-text-btn" onClick={() => navigate('/')}>
          返回意识之海
        </button>
      </main>
    );
  }

  if (!world) {
    return <main className="world-desk is-loading">正在进入世界…</main>;
  }

  return (
    <main ref={stageRef} className={`world-desk stage${night ? '' : ' is-paper'}`} aria-label={`${world.name} · 空世界`}>
      <h1 className="vh">虚无</h1>
      <VoidDeskCanvas onLog={say} />
      <i className="cm a" />
      <i className="cm b" />
      <i className="cm c" />
      <i className="cm d" />

      <div className="top">
        <div className="brand">
          <b>{world.name}</b>
          <i>sea of consciousness</i>
        </div>
        <div className="clk">
          <u />
          <span>{clock}</span>
          <small>世界诞生后 · {world.timeEngine ? timeSummary(world.timeEngine) : '时间尚未设定'}</small>
        </div>
      </div>
      <div className="vt" aria-hidden="true">
        NOTHING HAS HAPPENED YET · 000.000
      </div>

      {pins.map((pin) => (
        <Pin
          key={pin.id}
          pin={pin}
          onOpen={(next) => {
            if (next.k === 'hall') {
              void readTheme().then(applyTheme);
              navigate('/');
            } else if (next.k === 'skin') setPanel('beautify');
            else if (next.k === 'info') setPanel('settings');
            else if (next.k === 'store') setPanel('library');
            else if (next.k === 'app' && next.appId) {
              setOpenApp(next.appId);
              setPanel('app');
            }
          }}
        />
      ))}

      <svg className="thread" ref={svgRef} aria-hidden="true">
        <defs>
          <filter id="void-bl" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="1.8" />
          </filter>
        </defs>
      </svg>

      <p className={`log${logHot ? ' hot' : ''}`}>{log}</p>
      <div className="ctl">
        <span>轻点 · 涟漪　拨动 · 星空　图钉 · 入口</span>
      </div>

      {panel === 'library' ? (
        <WorldStore
          worldName={world.name}
          installs={installs}
          onClose={() => setPanel('none')}
          onPin={(id) => void onInstall(id)}
          onUnpin={(appId, name) => setUninstall({ appId, name })}
        />
      ) : null}

      {panel === 'app' && openApp === 'message' ? (
        <MessageApp
          world={world}
          identity={identity}
          characters={characters}
          onClose={() => {
            setPanel('none');
            setOpenApp('');
          }}
        />
      ) : null}

      {panel === 'beautify' || panel === 'settings' || (panel === 'app' && openApp !== 'message') ? (
        <div className={`desk-sheet${panel === 'beautify' ? ' is-ink' : ''}`} role="dialog" aria-modal="true">
          <header>
            <b>
              {panel === 'beautify'
                ? '美化'
                : panel === 'settings'
                  ? '世界'
                  : catalogEntry(openApp)?.name ?? '应用'}
            </b>
            <button type="button" className="desk-text-btn" onClick={() => setPanel('none')} aria-label="关闭">
              <SvgIcon name="close" />
            </button>
          </header>

          {panel === 'beautify' ? (
            <form
              className="desk-theme"
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                void saveTheme(
                  normalizeWorldTheme({
                    paper: String(data.get('paper') || theme.paper),
                    accent: String(data.get('accent') || theme.accent),
                    ink: String(data.get('ink') || theme.ink),
                    surface: String(data.get('surface') || theme.surface),
                    inkMuted: String(data.get('inkMuted') || theme.inkMuted),
                    line: String(data.get('line') || theme.line),
                    radius: String(data.get('radius') || theme.radius) as WorldTheme['radius'],
                    border: String(data.get('border') || theme.border) as WorldTheme['border'],
                    texture: String(data.get('texture') || theme.texture) as WorldTheme['texture'],
                    font: String(data.get('font') || theme.font) as WorldTheme['font'],
                    wallpaper: String(data.get('wallpaper') || theme.wallpaper) as WorldTheme['wallpaper'],
                    shell: String(data.get('shell') || theme.shell) as WorldTheme['shell'],
                    fill: String(data.get('fill') || theme.fill) as WorldTheme['fill'],
                  }),
                );
              }}
            >
              <p className="desk-ink-lede">
                只改这个世界。壳是底，颜色与底纹叠在底上面。星空壳和「有东西」等参考图后再开。
              </p>
              <b className="desk-ink-mark" aria-hidden="true">
                美
              </b>
              <fieldset className="desk-choice">
                <legend>世界的壳</legend>
                <label>
                  <input type="radio" name="shell" value="pin" defaultChecked={theme.shell !== 'starfield'} />
                  图钉 · 当前默认
                </label>
                <label className="is-wait">
                  <input type="radio" name="shell" value="starfield" disabled />
                  星空 · 待参考图
                </label>
              </fieldset>
              <fieldset className="desk-choice">
                <legend>填法</legend>
                <label>
                  <input type="radio" name="fill" value="empty" defaultChecked={theme.fill !== 'furnished'} />
                  虚无 · 空桌面
                </label>
                <label className="is-wait">
                  <input type="radio" name="fill" value="furnished" disabled />
                  有东西的世界 · 待参考图
                </label>
              </fieldset>
              <button
                type="button"
                className="desk-ink-flip"
                onClick={() => void saveTheme(invertWorldPolarity(theme))}
              >
                底色对调 · 现在是{night ? '黑' : '白'}
              </button>
              <div className="desk-swatches">
                <label>
                  纸
                  <input name="paper" type="color" defaultValue={theme.paper} key={theme.paper} />
                </label>
                <label>
                  表面
                  <input name="surface" type="color" defaultValue={theme.surface} key={theme.surface} />
                </label>
                <label>
                  强调
                  <input name="accent" type="color" defaultValue={theme.accent} key={theme.accent} />
                </label>
                <label>
                  墨
                  <input name="ink" type="color" defaultValue={theme.ink} key={theme.ink} />
                </label>
                <label>
                  淡墨
                  <input name="inkMuted" type="color" defaultValue={theme.inkMuted} key={theme.inkMuted} />
                </label>
                <label>
                  线
                  <input name="line" type="color" defaultValue={theme.line} key={theme.line} />
                </label>
              </div>
              <div className="desk-picks">
                <label>
                  圆角
                  <select name="radius" defaultValue={theme.radius}>
                    <option value="none">直角</option>
                    <option value="soft">微圆</option>
                    <option value="round">满圆</option>
                  </select>
                </label>
                <label>
                  边框
                  <select name="border" defaultValue={theme.border}>
                    <option value="hair">发丝</option>
                    <option value="ink">墨线</option>
                    <option value="heavy">加粗</option>
                  </select>
                </label>
                <label>
                  底纹
                  <select name="texture" defaultValue={theme.texture}>
                    <option value="plain">素纸</option>
                    <option value="grain">颗粒</option>
                    <option value="grid">网格</option>
                    <option value="wash">水渍</option>
                  </select>
                </label>
                <label>
                  字体
                  <select name="font" defaultValue={theme.font}>
                    <option value="product">产品默认</option>
                    <option value="serif">衬线</option>
                    <option value="mono">等宽</option>
                  </select>
                </label>
                <label>
                  壁纸构图
                  <select name="wallpaper" defaultValue={theme.wallpaper}>
                    <option value="void">虚无（当前空桌面）</option>
                    <option value="lattice">格网</option>
                    <option value="tide">潮线</option>
                    <option value="constellation">星座</option>
                  </select>
                </label>
              </div>
              <button type="submit">应用这张纸</button>
            </form>
          ) : null}

          {panel === 'settings' ? (
            <article className="desk-codex">
              <p>{world.description || '还没有写下世界观背景。'}</p>
              {world.places && world.places.length > 0 ? (
                <ul>
                  {world.places.map((place) => (
                    <li key={place}>{place}</li>
                  ))}
                </ul>
              ) : null}
              {world.loreEntries && world.loreEntries.length > 0 ? (
                <ul>
                  {world.loreEntries.map((entry) => (
                    <li key={entry.id}>
                      <b>{entry.keys.join(' / ') || '条目'}</b>
                      <span>{entry.content}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              <p>
                身份：{identity?.name.trim() || '进入后再决定'} · 角色 {characters.length} 位
              </p>
            </article>
          ) : null}

          {panel === 'app' ? (
            <article className="desk-codex">
              <p>{catalogEntry(openApp)?.note}</p>
              {openApp === 'roster' ? (
                <ul>
                  {characters.map((character) => (
                    <li key={character.id}>
                      <b>{character.name}</b>
                      <span>{character.profile || '尚无简介'}</span>
                    </li>
                  ))}
                  {characters.length === 0 ? <li>还没有写入角色。</li> : null}
                </ul>
              ) : null}
              {openApp === 'time' ? <p>{timeSummary(world.timeEngine)} 完整时钟运行会在后续接上。</p> : null}
            </article>
          ) : null}
        </div>
      ) : null}

      {uninstall ? (
        <div className="desk-confirm" role="alertdialog">
          <b>卸装 {uninstall.name}</b>
          <p>仅移出桌面会保留这个 App 在本世界的数据；清空则需要再确认。</p>
          <button type="button" onClick={() => void onHide(uninstall.appId)}>
            仅移出桌面
          </button>
          <button
            type="button"
            className="is-danger"
            onClick={() => {
              if (window.confirm(`确定清空「${uninstall.name}」在本世界的数据？`)) void onClear(uninstall.appId);
            }}
          >
            同时清空数据
          </button>
          <button type="button" onClick={() => setUninstall(null)}>
            取消
          </button>
        </div>
      ) : null}
    </main>
  );
}
