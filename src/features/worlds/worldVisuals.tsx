import type { CSSProperties } from 'react';
import type { SectionKey } from './worldCreationContent';

/** 稳定的伪随机：同一个字符串永远得到同一个 0~1 的数，避免每次渲染位置乱跳。 */
function hashUnit(seed: string): number {
  let hash = 2166136261;
  for (const char of seed) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967296;
}

const PLANE_SLOTS = [
  { x: 36, y: 118, w: 148, h: 90 },
  { x: 208, y: 102, w: 138, h: 76 },
  { x: 188, y: 228, w: 150, h: 96 },
  { x: 42, y: 268, w: 128, h: 82 },
  { x: 118, y: 372, w: 128, h: 28 },
  { x: 298, y: 366, w: 62, h: 34 },
];

const PLANE_FILLS = ['hatch', 'ink', 'dots', 'none', 'hatch', 'muted'];

export type MapModel = {
  phase: SectionKey;
  depth: number;
  worldName: string;
  excerpt: string;
  eraLabel: string;
  background: boolean;
  places: string[];
  loreCount: number;
  characters: { id: string; name: string }[];
  edges: [string, string][];
  self: boolean;
  timeline: boolean;
  clockRatio: number;
};

type LayerId = 'horizon' | 'plane' | 'rule' | 'time' | 'point' | 'line' | 'self';
type LayerTone = 'future' | 'live' | 'now';

const LAYER_LEGEND: { id: LayerId; label: string }[] = [
  { id: 'horizon', label: '背景' },
  { id: 'plane', label: '地点' },
  { id: 'rule', label: '规则' },
  { id: 'time', label: '时间' },
  { id: 'point', label: '角色' },
  { id: 'self', label: '身份' },
];

function toneOf(id: LayerId, model: MapModel): LayerTone {
  const phase = model.phase;
  const now: Record<SectionKey, LayerId[]> = {
    entry: [],
    world: ['horizon', 'plane', 'rule'],
    time: ['time'],
    cast: ['point', 'line'],
    seeds: ['point', 'line'],
    self: ['self'],
    result: ['horizon', 'plane', 'rule', 'time', 'point', 'line', 'self'],
  };
  const live: Record<LayerId, boolean> = {
    horizon: model.background || phase === 'world' || phase === 'result',
    plane: model.places.some((place) => place.trim()) || phase === 'world' || phase === 'result',
    rule: model.loreCount > 0 || phase === 'world' || phase === 'result',
    time: model.timeline || phase === 'time' || phase === 'result',
    point: model.characters.length > 0 || phase === 'cast' || phase === 'seeds' || phase === 'result',
    line: model.characters.length > 1 || model.edges.length > 0 || phase === 'cast' || phase === 'seeds',
    self: model.self || phase === 'self' || phase === 'result',
  };
  if (now[phase]?.includes(id)) return 'now';
  if (live[id]) return 'live';
  return 'future';
}

function layerClass(id: LayerId, tone: LayerTone): string {
  return `wm-layer wm-${id} is-${tone}`;
}

/** 每一步叠一层：已完成的留在图上，当前步用强调色压在最前。 */
export function WorldMapPanel({ model }: { model: MapModel }) {
  const places = model.places.filter((place) => place.trim().length > 0);
  const shown = places.length > 0 ? Math.min(PLANE_SLOTS.length, places.length) : Math.min(3, 1 + model.depth);
  const sheets = Math.min(6, 1 + Math.max(0, model.depth));
  const displayName = model.worldName.trim() || (model.depth === 0 ? '' : '未命名');

  const tones = Object.fromEntries(LAYER_LEGEND.map((item) => [item.id, toneOf(item.id, model)])) as Record<
    LayerId,
    LayerTone
  >;
  tones.line = toneOf('line', model);

  const planes = PLANE_SLOTS.slice(0, shown).map((slot, index) => {
    const jitterX = (hashUnit(`pl${index}`) - 0.5) * 14;
    const jitterY = (hashUnit(`pl${index}y`) - 0.5) * 12;
    const skew = 14 + hashUnit(`pl${index}s`) * 16;
    return {
      slot,
      x: slot.x + jitterX,
      y: slot.y + jitterY,
      skew,
      fill: PLANE_FILLS[index % PLANE_FILLS.length],
      ghost: places.length === 0,
      label: places[index]?.trim() ?? '',
    };
  });

  const points = planes.map((plane, index) => {
    const u = 0.2 + hashUnit(`cu${index}`) * 0.6;
    const v = 0.28 + hashUnit(`cv${index}`) * 0.5;
    return {
      x: plane.x + plane.skew * (1 - v) + plane.slot.w * u,
      y: plane.y + plane.slot.h * v,
    };
  });

  const nowX = 22 + model.clockRatio * 356;
  const ruleLineCount = Math.max(2, Math.min(6, (model.loreCount || 0) + (tones.rule === 'now' ? 3 : 1)));

  return (
    <div className={'wm' + (model.depth > 0 ? ' is-built' : '')} data-depth={model.depth} data-phase={model.phase}>
      <span className="wm-lb">
        世界正在成形 <i>· LIVE</i>
      </span>
      <svg className="wm-svg" viewBox="0 0 400 480" role="img" aria-label="世界构成随步骤叠加预览">
        <defs>
          <pattern id="wm-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="1.2" height="6" fill="var(--ink)" />
          </pattern>
          <pattern id="wm-dots" width="5" height="5" patternUnits="userSpaceOnUse">
            <circle cx="2.5" cy="2.5" r="1.3" fill="var(--ink)" />
          </pattern>
          <pattern id="wm-rule" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)">
            <rect width="0.7" height="3.2" fill="var(--ink)" />
          </pattern>
        </defs>

        <g className="wm-base">
          {Array.from({ length: 9 }, (_, index) => (
            <line key={`gx${index}`} x1={40 + index * 40} y1="0" x2={40 + index * 40} y2="480" />
          ))}
          {Array.from({ length: 11 }, (_, index) => (
            <line key={`gy${index}`} x1="0" y1={40 + index * 40} x2="400" y2={40 + index * 40} />
          ))}
        </g>

        <g className="wm-stack" aria-hidden="true">
          {Array.from({ length: sheets }, (_, index) => {
            const inset = 18 - index * 3;
            const shift = (sheets - 1 - index) * 7;
            return (
              <rect
                key={`sheet${index}`}
                className={'wm-sheet' + (index === sheets - 1 ? ' is-front' : '')}
                x={inset + shift}
                y={28 + shift * 0.4}
                width={400 - inset * 2 - shift}
                height={424 - inset * 2 - shift * 0.4}
              />
            );
          })}
        </g>

        <g className="wm-compass" aria-hidden="true">
          <circle cx="352" cy="48" r="22" />
          <line x1="352" y1="28" x2="352" y2="68" />
          <line x1="332" y1="48" x2="372" y2="48" />
          <polygon points="352,26 356,40 348,40" />
          <text x="352" y="46">N</text>
        </g>

        <g className="wm-stars" aria-hidden="true">
          {Array.from({ length: 10 + model.depth * 2 + Math.min(8, model.loreCount) }, (_, index) => {
            const x = 24 + hashUnit(`sx${index}${model.worldName}`) * 350;
            const y = 36 + hashUnit(`sy${index}${model.excerpt}`) * 400;
            const r = 0.6 + hashUnit(`sr${index}`) * 1.8;
            return <circle key={`st${index}`} className={index % 4 === 0 ? 'is-accent' : ''} cx={x} cy={y} r={r} />;
          })}
        </g>

        <rect className="wm-scan" x="0" y="0" width="400" height="18" />

        {displayName ? (
          <text className="wm-giant" x="20" y="86">
            {Array.from(displayName).slice(0, 4).join('')}
          </text>
        ) : (
          <text className="wm-giant is-empty" x="20" y="86">
            空
          </text>
        )}

        {model.excerpt ? (
          <text className="wm-quote" x="24" y="104">
            {model.excerpt}
            {model.excerpt.length >= 28 ? '…' : ''}
          </text>
        ) : (
          <text className="wm-quote is-empty" x="24" y="104">
            {model.phase === 'entry' ? '选择一个起点，图层会叠上来' : '这一层还空着'}
          </text>
        )}

        {model.eraLabel ? (
          <text className="wm-era" x="24" y="122">
            {model.eraLabel}
          </text>
        ) : null}

        <text className="wm-phase" x="388" y="168" transform="rotate(90 388 168)">
          {model.phase}
        </text>

        <g className={layerClass('plane', tones.plane)}>
          {planes.map((plane, index) => {
            const points2 = [
              `${plane.x + plane.skew},${plane.y}`,
              `${plane.x + plane.slot.w + plane.skew},${plane.y}`,
              `${plane.x + plane.slot.w},${plane.y + plane.slot.h}`,
              `${plane.x},${plane.y + plane.slot.h}`,
            ].join(' ');
            const fill =
              plane.fill === 'hatch'
                ? 'url(#wm-hatch)'
                : plane.fill === 'dots'
                  ? 'url(#wm-dots)'
                  : plane.fill === 'muted'
                    ? 'url(#wm-rule)'
                    : plane.fill === 'ink'
                      ? 'var(--ink)'
                      : 'none';
            return (
              <g key={`plane${index}`} className="wm-item" style={{ '--i': index } as CSSProperties}>
                <polygon
                  className={plane.ghost ? 'wm-ghost' : ''}
                  points={points2}
                  fill={fill}
                  stroke="var(--ink)"
                  strokeDasharray={plane.ghost ? '4 3' : undefined}
                />
                {plane.label ? (
                  <text className="wm-plane-label" x={plane.x + 10} y={plane.y + plane.slot.h - 10}>
                    {plane.label.slice(0, 6)}
                  </text>
                ) : null}
              </g>
            );
          })}
        </g>

        {planes.length > 1 ? (
          <g className="wm-place-routes" aria-hidden="true">
            {planes.slice(1).map((plane, index) => {
              const from = planes[index];
              const ax = from.x + from.slot.w * 0.5;
              const ay = from.y + from.slot.h * 0.5;
              const bx = plane.x + plane.slot.w * 0.5;
              const by = plane.y + plane.slot.h * 0.5;
              return (
                <path
                  key={`pr${index}`}
                  d={`M${ax} ${ay} Q ${(ax + bx) / 2} ${(ay + by) / 2 - 28} ${bx} ${by}`}
                />
              );
            })}
          </g>
        ) : null}

        <g className={layerClass('horizon', tones.horizon)}>
          <line
            className={'wm-item' + (model.background ? ' wm-draw' : ' wm-ghost')}
            x1="8"
            y1="72"
            x2="392"
            y2="72"
            pathLength={1}
          />
          {model.background ? <line className="wm-horizon-thick" x1="8" y1="76" x2="180" y2="76" /> : null}
        </g>

        <g className={layerClass('rule', tones.rule)}>
          {Array.from({ length: ruleLineCount }, (_, index) => {
            const y0 = 112 + hashUnit(`ru${index}`) * 280;
            const angle = (hashUnit(`rua${index}`) - 0.5) * 0.55;
            const y1 = y0 + 420 * Math.tan(angle);
            const ghost = model.loreCount === 0;
            return (
              <line
                key={`rule${index}`}
                className={'wm-item' + (ghost ? ' wm-ghost' : ' wm-draw')}
                style={{ '--i': index } as CSSProperties}
                x1="-10"
                y1={y0}
                x2="410"
                y2={y1}
                pathLength={1}
              />
            );
          })}
        </g>

        <g className={layerClass('time', tones.time)}>
          {model.timeline ? (
            <>
              <path className="wm-time-arc" d="M24 430 C 120 390, 280 470, 376 418" />
              <line className="wm-flow" x1="16" y1="438" x2="384" y2="438" />
              <line className="wm-timenow" x1={nowX} y1="78" x2={nowX} y2="452" />
              <rect className="wm-blink" x={nowX - 3.5} y="446.5" width="7" height="7" fill="var(--accent)" />
            </>
          ) : (
            <line className="wm-ghost" x1="16" y1="440" x2="384" y2="440" strokeDasharray="4 3" />
          )}
        </g>

        <g className={layerClass('line', tones.line)}>
          {model.edges.slice(0, 10).map(([from, to], index) => {
            const a = model.characters.findIndex((character) => character.id === from);
            const b = model.characters.findIndex((character) => character.id === to);
            if (a < 0 || b < 0) return null;
            const pa = points[a % points.length];
            const pb = points[b % points.length];
            if (!pa || !pb) return null;
            const midX = (pa.x + pb.x) / 2;
            const midY = (pa.y + pb.y) / 2 + 26;
            return (
              <path
                key={`edge${index}`}
                className="wm-edge wm-item"
                style={{ '--i': index } as CSSProperties}
                d={`M${pa.x} ${pa.y}Q${midX} ${midY} ${pb.x} ${pb.y}`}
                pathLength={1}
              />
            );
          })}
        </g>

        <g className={layerClass('point', tones.point)}>
          {model.characters.length > 0 ? (
            model.characters.slice(0, 9).map((character, index) => {
              const point = points[index % points.length];
              const mark = Array.from(character.name.trim() || '·')[0];
              return (
                <g key={character.id} className="wm-point-g wm-item" style={{ '--i': index } as CSSProperties}>
                  <circle className="wm-point" cx={point.x} cy={point.y} r="7" />
                  <text className="wm-point-label" x={point.x + 10} y={point.y + 4}>
                    {(character.name.trim() || mark).slice(0, 6)}
                  </text>
                </g>
              );
            })
          ) : (
            <>
              <circle className="wm-point wm-ghost" cx="118" cy="352" r="6" strokeDasharray="3 3" />
              <circle className="wm-point wm-ghost" cx="266" cy="330" r="6" strokeDasharray="3 3" />
            </>
          )}
        </g>

        <g className={layerClass('self', tones.self)}>
          <rect className={'wm-self' + (model.self ? ' is-set' : '')} x="176" y="196" width="48" height="48" />
          <text className="wm-self-label" x="200" y="226">
            你
          </text>
        </g>
      </svg>
      <ul className="wm-legend">
        {LAYER_LEGEND.map((item) => (
          <li key={item.id} className={'wm-legend-item is-' + tones[item.id]}>
            <i aria-hidden="true" />
            {item.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export type GraphNode = { id: string; label: string };
export type GraphEdge = { a: string; b: string; label?: string };

/** 红线关系图：圆周布点 + 曲线牵连。 */
export function RedThreadGraph({ nodes, edges, empty }: { nodes: GraphNode[]; edges: GraphEdge[]; empty: string }) {
  if (nodes.length === 0) {
    return (
      <div className="graph">
        <p className="graph-empty">{empty}</p>
      </div>
    );
  }

  const radiusX = 0.34;
  const radiusY = 0.3;
  const positions = nodes.map((node, index) => {
    const angle = -Math.PI / 2 + (index / nodes.length) * Math.PI * 2 + (nodes.length === 2 ? Math.PI / 2 : 0);
    return {
      node,
      x: 0.5 + Math.cos(angle) * radiusX,
      y: 0.5 + Math.sin(angle) * radiusY,
    };
  });

  return (
    <div className="graph">
      <svg viewBox="0 0 640 340" role="img" aria-label="角色关系图">
        {edges.map((edge, index) => {
          const from = positions.find((item) => item.node.id === edge.a);
          const to = positions.find((item) => item.node.id === edge.b);
          if (!from || !to) return null;
          const ax = from.x * 640;
          const ay = from.y * 340;
          const bx = to.x * 640;
          const by = to.y * 340;
          const cx = (ax + bx) / 2 + 18;
          const cy = (ay + by) / 2 + 40;
          return (
            <g key={`${edge.a}-${edge.b}-${index}`} className="graph-edge">
              <path className="graph-shadow" d={`M${ax} ${ay}Q${cx} ${cy} ${bx} ${by}`} />
              <path className="graph-thread" d={`M${ax} ${ay}Q${cx} ${cy} ${bx} ${by}`} pathLength={1} />
              {edge.label ? (
                <text className="graph-label" x={(ax + 2 * cx + bx) / 4} y={(ay + 2 * cy + by) / 4}>
                  {edge.label}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      {positions.map((position) => (
        <div
          key={position.node.id}
          className="graph-node"
          style={{ left: `${position.x * 100}%`, top: `${position.y * 100}%` }}
        >
          <i aria-hidden="true" />
          <b>{position.node.label}</b>
        </div>
      ))}
    </div>
  );
}
