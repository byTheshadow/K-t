import { useMemo, useState, type CSSProperties } from 'react';
import type { AppInstallRecord } from '../../data/db';
import {
  APP_CATEGORIES,
  BUILTIN_APPS,
  catalogEntry,
  isLockedApp,
  type BuiltinAppId,
} from '../../data/appInstalls';
import { SvgIcon } from '../../components/SvgIcon';
import { StoreAppIcon } from './storeIcons';

const POS: Record<string, string> = {
  message: '--x:4;--y:6;--s:44;--dx:2;--dy:4;--ds:15;--ax:6px;--ay:-8px;--ft:12s;--fd:0s',
  calendar: '--x:52;--y:62;--s:38;--dx:58;--dy:6;--ds:14;--ax:-8px;--ay:8px;--ft:11s;--fd:-1.3s',
  settings: '--x:8;--y:128;--s:42;--dx:8;--dy:52;--ds:15;--ax:9px;--ay:-6px;--ft:13s;--fd:-2s',
  roster: '--x:54;--y:190;--s:40;--dx:62;--dy:50;--ds:14;--ax:-6px;--ay:10px;--ft:10s;--fd:-.8s',
  identity: '--x:10;--y:262;--s:40;--dx:18;--dy:96;--ds:14;--ax:4px;--ay:-10px;--ft:14s;--fd:-2.4s',
  time: '--x:56;--y:328;--s:40;--dx:66;--dy:94;--ds:14;--ax:-7px;--ay:6px;--ft:12s;--fd:-1.6s',
  lightcone: '--x:22;--y:398;--s:42;--dx:36;--dy:138;--ds:15;--ax:8px;--ay:-8px;--ft:13s;--fd:-3s',
};

export function WorldStore({
  worldName,
  installs,
  onClose,
  onPin,
  onUnpin,
}: {
  worldName: string;
  installs: AppInstallRecord[];
  onClose: () => void;
  onPin: (appId: BuiltinAppId) => void;
  onUnpin: (appId: string, name: string) => void;
}) {
  const [filter, setFilter] = useState<'all' | keyof typeof APP_CATEGORIES>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [dockOpen, setDockOpen] = useState(false);
  const pinned = useMemo(() => new Set(installs.filter((item) => item.enabled).map((item) => item.appId)), [installs]);
  const open = openId ? catalogEntry(openId) : undefined;
  const pinnedCount = String(pinned.size).padStart(2, '0');

  return (
    <div className="desk-store" role="dialog" aria-modal="true" aria-label="应用商店">
      <div className="store-glow" aria-hidden="true">
        <i className="g1" />
        <i className="g2" />
      </div>

      <nav className="store-nav">
        <b>应用商店</b>
        <button type="button" onClick={onClose} aria-label="关闭商店">
          关闭
        </button>
      </nav>

      <header className="store-hero">
        <div className="store-orb" aria-hidden="true" />
        <i className="store-fr a" aria-hidden="true" />
        <i className="store-fr b" aria-hidden="true" />
        <i className="store-vl a" aria-hidden="true" />
        <i className="store-vl b" aria-hidden="true" />
        <svg className="store-spark a" viewBox="0 0 100 100" aria-hidden="true">
          <path d="M50 0C53 38 62 47 100 50 62 53 53 62 50 100 47 62 38 53 0 50 38 47 47 38 50 0Z" />
        </svg>
        <svg className="store-spark b" viewBox="0 0 100 100" aria-hidden="true">
          <path d="M50 0C53 38 62 47 100 50 62 53 53 62 50 100 47 62 38 53 0 50 38 47 47 38 50 0Z" />
        </svg>
        <h2 className="store-gt" aria-label="商店">
          <span>商</span>
          <span className="b">店</span>
        </h2>
        <div className="store-go" aria-hidden="true">
          STORE
        </div>
        <p className="store-pm">
          世界刚被创造，
          <br />
          里面什么都没有。
          <br />
          每个应用都由一根线，
          <br />
          系在同一枚图钉上。
        </p>
        <span className="store-vt">All threads lead to one pin</span>
        <span className="store-hint">↓ 抓住一件，钉入这个世界</span>
      </header>

      <div className="store-strip">
        <span>
          类型<b>应用</b>
        </span>
        <span>
          数量<b>{String(BUILTIN_APPS.length).padStart(2, '0')}</b>
        </span>
        <span>
          已钉入
          <b>
            <em>{pinnedCount}</em>
          </b>
        </span>
        <span>
          世界<b>{worldName}</b>
        </span>
      </div>

      <div className="store-rail" role="group" aria-label="应用分类">
        <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
          全部 <small>{String(BUILTIN_APPS.length).padStart(2, '0')}</small>
        </button>
        {(Object.keys(APP_CATEGORIES) as Array<keyof typeof APP_CATEGORIES>).map((key) => (
          <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>
            {APP_CATEGORIES[key]}{' '}
            <small>{String(BUILTIN_APPS.filter((app) => app.category === key).length).padStart(2, '0')}</small>
          </button>
        ))}
      </div>

      <section className="store-field">
        <div className="store-hd">
          <span>漂浮中 / Floating</span>
          <span>{worldName}</span>
        </div>
        <div className="store-grid">
          <b className="store-gx" aria-hidden="true">
            漂
          </b>
          {BUILTIN_APPS.map((app, index) => (
            <article
              key={app.id}
              className={`store-app fm-${app.frame}${pinned.has(app.id) ? ' on' : ''}${filter !== 'all' && app.category !== filter ? ' dim' : ''}`}
              style={
                {
                  '--ar': '1',
                  ...Object.fromEntries(
                    (POS[app.id] ?? POS.message).split(';').map((part) => {
                      const [key, value] = part.split(':');
                      return [key, value];
                    }),
                  ),
                } as CSSProperties
              }
            >
              <button type="button" className="store-hit" onClick={() => setOpenId(app.id)} aria-label={`${app.name}，查看详情`}>
                <span className="store-mi">
                  <span>
                    No-{String(index + 1).padStart(3, '0')} · {APP_CATEGORIES[app.category]}
                  </span>
                </span>
                <span className="store-art">
                  <StoreAppIcon appId={app.id} />
                </span>
                <span className="store-nm">{app.name}</span>
                <span className="store-en">{app.latin}</span>
              </button>
              <i className="store-pn" aria-hidden="true" />
            </article>
          ))}
        </div>
      </section>

      <section className="store-pap">
        <span className="store-mc">档案 / {worldName}</span>
        <h3>已钉入</h3>
        <div className="store-cn">
          {pinnedCount}
          <i>/{String(BUILTIN_APPS.length).padStart(2, '0')}</i>
        </div>
        <ol>
          {BUILTIN_APPS.filter((app) => pinned.has(app.id)).map((app, index) => (
            <li key={app.id}>
              <span>No-{String(index + 1).padStart(3, '0')}</span>
              <b>{app.name}</b>
              <em>{APP_CATEGORIES[app.category]}</em>
            </li>
          ))}
          {pinned.size === 0 ? <li className="empty">世界仍是空的。抓住一件，把它钉进来。</li> : null}
        </ol>
      </section>

      <aside className={`store-dock${dockOpen ? ' is-open' : ''}`}>
        <div className="store-dock-pane" id="store-dock-pane" aria-hidden={!dockOpen}>
          <div>
            <small>世界</small>
            <b>{worldName}</b>
            <span>
              <em>{pinnedCount}</em>已钉入
            </span>
            <button type="button" className="store-dock-fold" onClick={() => setDockOpen(false)}>
              收起
            </button>
          </div>
        </div>
        <button
          type="button"
          className="store-dock-fab"
          aria-expanded={dockOpen}
          aria-controls="store-dock-pane"
          onClick={() => setDockOpen((open) => !open)}
        >
          <i className="store-dock-pin" aria-hidden="true" />
          <span>{dockOpen ? '收起' : '钉'}</span>
        </button>
      </aside>

      {open ? (
        <div className="store-sheet on">
          <button type="button" className="store-bd" aria-label="关闭详情" onClick={() => setOpenId(null)} />
          <div className="store-pp" role="document">
            <div className="store-sk">
              <span>No-{String(BUILTIN_APPS.findIndex((app) => app.id === open.id) + 1).padStart(3, '0')}</span>
              <span>{APP_CATEGORIES[open.category]}</span>
              <button type="button" onClick={() => setOpenId(null)} aria-label="关闭">
                关闭
              </button>
            </div>
            <div className="store-sg">
              <StoreAppIcon appId={open.id} />
              <div>
                <h3>{open.name}</h3>
                <i>{open.latin}</i>
              </div>
            </div>
            <p>{open.note}</p>
            <dl>
              <div>
                <dt>它做什么</dt>
                <dd>{open.does}</dd>
              </div>
              <div>
                <dt>它会改变什么</dt>
                <dd>{open.changes}</dd>
              </div>
            </dl>
            {isLockedApp(open.id) ? (
              <p className="store-lock">常驻 · 不可卸装</p>
            ) : pinned.has(open.id) ? (
              <button type="button" className="store-get is-on" onClick={() => onUnpin(open.id, open.name)}>
                已钉入 · 卸装
              </button>
            ) : (
              <button type="button" className="store-get" onClick={() => onPin(open.id)}>
                钉入世界
                <SvgIcon name="arrow" />
              </button>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
