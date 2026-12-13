import { useMemo, useState, type CSSProperties } from 'react';
import type { AppInstallRecord } from '../../data/db';
import {
  APP_CATEGORIES,
  BUILTIN_APPS,
  catalogEntry,
  type BuiltinAppId,
} from '../../data/appInstalls';
import { SvgIcon } from '../../components/SvgIcon';

const POS: Record<string, string> = {
  message: '--x:4;--y:8;--s:46;--dx:2;--dy:8;--ds:16;--ax:6px;--ay:-10px;--ft:12s;--fd:0s',
  roster: '--x:52;--y:20;--s:40;--dx:24;--dy:4;--ds:14;--ax:-8px;--ay:8px;--ft:11s;--fd:-1.3s',
  time: '--x:8;--y:78;--s:44;--dx:40;--dy:2;--ds:13;--ax:9px;--ay:-6px;--ft:13s;--fd:-2s',
  beautify: '--x:50;--y:92;--s:42;--dx:62;--dy:10;--ds:15;--ax:-6px;--ay:10px;--ft:10s;--fd:-.8s',
  settings: '--x:24;--y:150;--s:48;--dx:78;--dy:18;--ds:14;--ax:4px;--ay:-12px;--ft:14s;--fd:-2.4s',
};

function appArt(id: string) {
  if (id === 'time') {
    return (
      <g>
        <circle cx="50" cy="50" r="36" />
        <path d="M50 50V26M50 50L67 60" />
        <rect className="rf" x="47" y="12" width="6" height="6" />
      </g>
    );
  }
  if (id === 'roster') {
    return (
      <g>
        <rect x="22" y="8" width="56" height="84" />
        <path d="M30 24H70M30 32H56" />
        <rect x="30" y="42" width="22" height="22" />
        <rect className="rf" x="60" y="44" width="12" height="8" />
      </g>
    );
  }
  if (id === 'beautify') {
    return (
      <g>
        <circle cx="42" cy="54" r="34" />
        <circle cx="58" cy="46" r="30" strokeDasharray="3 3" />
        <rect className="rf" x="66" y="10" width="16" height="16" />
      </g>
    );
  }
  if (id === 'settings') {
    return (
      <g>
        <polygon points="52,22 84,38 76,76 40,80" />
        <path d="M16 30L52 22M16 30L40 80" />
        <rect className="rf" x="71" y="71" width="10" height="10" />
      </g>
    );
  }
  return (
    <g>
      <rect x="12" y="26" width="76" height="50" />
      <path d="M12 26L50 56L88 26" />
      <rect className="rf" x="72" y="32" width="11" height="14" />
    </g>
  );
}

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
  const pinned = useMemo(() => new Set(installs.filter((item) => item.enabled).map((item) => item.appId)), [installs]);
  const open = openId ? catalogEntry(openId) : undefined;
  const pinnedCount = String(pinned.size).padStart(2, '0');

  return (
    <div className="desk-store" role="dialog" aria-modal="true" aria-label="应用商店">
      <nav className="store-nav">
        <b>应用商店</b>
        <button type="button" onClick={onClose} aria-label="关闭商店">
          关闭
        </button>
      </nav>

      <header className="store-hero">
        <div className="store-orb" aria-hidden="true" />
        <h2 className="store-gt" aria-label="商店">
          <span>商</span>
          <span>店</span>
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
                    POS[app.id].split(';').map((part) => {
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
                  <svg className="store-ico" viewBox="0 0 100 100" aria-hidden="true">
                    {appArt(app.id)}
                  </svg>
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

      <aside className="store-dock">
        <div>
          <i className="store-dock-pin" aria-hidden="true" />
          <div>
            <small>世界</small>
            <b>{worldName}</b>
          </div>
        </div>
        <span>
          <em>{pinnedCount}</em>已钉入
        </span>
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
              <svg viewBox="0 0 100 100" aria-hidden="true">
                {appArt(open.id)}
              </svg>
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
            {pinned.has(open.id) ? (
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
