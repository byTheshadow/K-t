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
  { x: 26, y: 128, w: 156, h: 98 },
  { x: 206, y: 110, w: 148, h: 82 },
  { x: 196, y: 238, w: 156, h: 102 },
  { x: 34, y: 286, w: 138, h: 88 },
  { x: 120, y: 384, w: 138, h: 32 },
  { x: 302, y: 378, w: 68, h: 38 },
];

const PLANE_FILLS = ['hatch', 'ink', 'dots', 'none', 'hatch', 'muted'];

export type MapModel = {
  phase: SectionKey;
  background: boolean;
  places: string[];
  rules: string[];
  hooks: string[];
  characters: { id: string; name: string }[];
  edges: [string, string][];
  self: boolean;
  timeline: boolean;
  clockRatio: number;
};

/** 每一步点亮世界图的一部分，其余部分压暗。 */
const FOCUS: Record<SectionKey, string[] | null> = {
  entry: null,
  world: ['horizon', 'plane', 'rule', 'hook'],
  time: ['time'],
  cast: ['point', 'line'],
  seeds: ['point', 'line'],
  self: ['self'],
  result: null,
};

const LAYER_ORDER: Record<string, number> = {
  plane: 0,
  horizon: 0.4,
  rule: 0.6,
  time: 1,
  point: 1.3,
  line: 1.7,
  hook: 2,
  self: 2.3,
};

function layerClass(layer: string, focus: string[] | null): string {
  const dim = focus && !focus.includes(layer) ? ' is-dim' : '';
  return `wm-layer wm-${layer}${dim}`;
}

export function WorldMapPanel({ model }: { model: MapModel }) {
  const focus = FOCUS[model.phase];
  const places = model.places.filter((place) => place.trim().length > 0);
  const shown = places.length > 0 ? Math.min(PLANE_SLOTS.length, places.length) : 3;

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
    };
  });

  const points = planes.map((plane, index) => {
    const u = 0.2 + hashUnit(`cu${index}`) * 0.6;
    const v = 0.28 + hashUnit(`cv${index}`) * 0.5;
    return {
      x: plane.x + plane.skew * (1 - v) + plane.slot.w * u,
      y: plane.y + plane.slot.h * v,
      delay: LAYER_ORDER.point + index * 0.09,
    };
  });

  const nowX = 16 + model.clockRatio * 368;

  return (
    <div className="wm">
      <svg className="wm-svg" viewBox="0 0 400 480" role="img" aria-label="世界图">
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

        <g className={layerClass('plane', focus)}>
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
              <polygon
                key={`plane${index}`}
                className={'wm-item' + (plane.ghost ? ' wm-ghost' : '')}
                style={{ '--i': index } as CSSProperties}
                points={points2}
                fill={fill}
                stroke="var(--ink)"
                strokeDasharray={plane.ghost ? '4 3' : undefined}
              />
            );
          })}
        </g>

        <g className={layerClass('horizon', focus)}>
          <line
            className={'wm-item' + (model.background ? ' wm-draw' : ' wm-ghost')}
            x1="0"
            y1="80"
            x2="400"
            y2="80"
            pathLength={1}
          />
        </g>

        <g className={layerClass('rule', focus)}>
          {Array.from({ length: Math.max(3, Math.min(5, model.rules.filter((rule) => rule.trim()).length || 3)) }, (_, index) => {
            const y0 = 112 + hashUnit(`ru${index}`) * 280;
            const angle = (hashUnit(`rua${index}`) - 0.5) * 0.6;
            const y1 = y0 + 420 * Math.tan(angle);
            const ghost = model.rules.filter((rule) => rule.trim()).length === 0;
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

        <g className={layerClass('hook', focus)}>
          {Array.from({ length: Math.max(2, model.hooks.length) }, (_, index) => {
            const y = 300 + index * 42;
            const ghost = model.hooks.length === 0;
            return (
              <path
                key={`hook${index}`}
                className={'wm-item' + (ghost ? ' wm-ghost' : ' wm-draw')}
                style={{ '--i': index } as CSSProperties}
                d={`M250 ${y}C320 ${y - 28} 380 ${y + 26} 428 ${y - 12}`}
                pathLength={1}
              />
            );
          })}
        </g>

        <g className={layerClass('time', focus)}>
          {model.timeline ? (
            <>
              <line className="wm-flow" x1="16" y1="428" x2="384" y2="428" />
              <line className="wm-timenow" x1={nowX} y1="82" x2={nowX} y2="448" />
              <rect className="wm-blink" x={nowX - 3.5} y="436.5" width="7" height="7" fill="var(--accent)" />
            </>
          ) : (
            <line className="wm-ghost" x1="16" y1="440" x2="384" y2="440" strokeDasharray="4 3" />
          )}
        </g>

        <g className={layerClass('line', focus)}>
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

        <g className={layerClass('point', focus)}>
          {model.characters.length > 0 ? (
            model.characters.slice(0, 9).map((character, index) => {
              const point = points[index % points.length];
              return (
                <circle
                  key={character.id}
                  className="wm-point wm-item"
                  style={{ '--i': index } as CSSProperties}
                  cx={point.x}
                  cy={point.y}
                  r="6"
                />
              );
            })
          ) : (
            <>
              <circle className="wm-point wm-ghost" cx="118" cy="352" r="6" strokeDasharray="3 3" />
              <circle className="wm-point wm-ghost" cx="266" cy="330" r="6" strokeDasharray="3 3" />
            </>
          )}
        </g>

        <g className={layerClass('self', focus)}>
          <rect className="wm-self" x="176" y="196" width="48" height="48" />
        </g>
      </svg>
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
      <svg viewBox="0 0 640 340" role="img" aria-label="角色关系">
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
