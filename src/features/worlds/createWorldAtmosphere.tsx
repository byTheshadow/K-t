import type { CSSProperties } from 'react';

/** 把动画延迟写成 CSS 变量，交给样式表的 --d 使用。 */
function at(seconds: number): CSSProperties {
  return { '--d': `${seconds}s` } as CSSProperties;
}

/**
 * 页面底层的装饰场：几何面、贯穿线、路径、点位、环形轨迹与星点。
 * 纯粹是视觉语言，不承载任何产品含义，也不参与可访问性树。
 */
export function WorldForgeAmbience() {
  return (
    <>
      <div className="wf-ambient" aria-hidden="true">
        <svg viewBox="0 0 1200 900" preserveAspectRatio="xMidYMid slice" focusable="false">
          <g>
            <polygon className="wf-plane" points="118,158 356,110 316,248 82,284" />
            <polygon className="wf-plane wf-plane-solid" points="822,208 1078,150 1038,308 782,348" />
            <path className="wf-geo" d="M42 410L1130 338" />
            <path className="wf-geo wf-geo-accent" d="M90 520L1090 438" />
            <path className="wf-geo" d="M262 34L528 822M572 12L828 762" />
            <circle className="wf-node" cx="274" cy="222" r="7" />
            <circle className="wf-node wf-node-hollow" cx="876" cy="280" r="7" />
            <circle className="wf-node" cx="710" cy="620" r="5" />
            <g className="wf-rings">
              <circle cx="1012" cy="678" r="72" />
              <circle cx="1012" cy="678" r="116" />
              <circle cx="1012" cy="678" r="160" />
            </g>
          </g>
          <path className="wf-wave" d="M-80 210C190 100 380 310 660 190S1030 110 1280 250" />
          <path className="wf-wave wf-wave-slow" d="M-80 650C220 520 420 760 720 610S1040 520 1280 690" />
          <path className="wf-route" d="M80 790C260 620 430 700 570 500S870 170 1160 90" />
          <path className="wf-route wf-route-accent" d="M120 120C300 260 420 140 650 320S940 530 1140 430" />
        </svg>
        <span className="wf-rule" style={{ left: '14%', top: 0, bottom: 0 }} />
        <span className="wf-rule" style={{ right: '6%', top: 0, height: '38%' }} />
        <span className="wf-frame wf-frame-a" />
        <span className="wf-frame wf-frame-b" />
        {Array.from({ length: 12 }, (_, index) => (
          <i key={index} className={'wf-star' + (index % 5 === 1 ? ' wf-star-accent' : '')} />
        ))}
      </div>
      <div className="wf-grain" aria-hidden="true" />
    </>
  );
}

const HATCH_ID = { world: 'wf-hatch-world', people: 'wf-hatch-people' } as const;

type PlotDirection = keyof typeof HATCH_ID;

/**
 * 方向卡里的小图示：一条地平线、几块几何面、几个点位。
 * 它说明「先有谁」，不解释点线面本身代表什么。
 */
export function DirectionPlot({ direction }: { direction: PlotDirection }) {
  const hatch = HATCH_ID[direction];
  return (
    <div className="wf-dir-plot">
      <svg viewBox="0 0 300 170" focusable="false" aria-hidden="true">
        <defs>
          <pattern id={hatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="1.2" height="6" fill="var(--ink)" />
          </pattern>
        </defs>

        {direction === 'world' ? (
          <>
            <path className="wf-plot-line" pathLength={1} style={at(0.1)} d="M-6 24H306" />
            <polygon className="wf-plot-fill" style={at(0.45)} points="44,46 168,46 152,102 28,102" fill={`url(#${hatch})`} />
            <path className="wf-plot-line" pathLength={1} style={at(0.4)} d="M44 46H168L152 102H28Z" />
            <polygon className="wf-plot-fill" style={at(0.72)} points="188,72 278,72 266,134 176,134" fill="var(--ink)" />
            <path className="wf-plot-line" pathLength={1} style={at(0.68)} d="M188 72H278L266 134H176Z" />
            <path className="wf-plot-line" pathLength={1} style={at(0.9)} d="M-6 154L306 116" />
            <path className="wf-plot-line" pathLength={1} style={at(1.05)} d="M-6 60L306 76" />
            <rect className="wf-plot-point" style={at(1.25)} x="76" y="74" width="10" height="10" fill="var(--ink)" stroke="var(--paper)" strokeWidth="1.5" />
            <rect className="wf-plot-point" style={at(1.4)} x="199" y="96" width="10" height="10" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.5" />
            <rect className="wf-plot-point" style={at(1.55)} x="240" y="114" width="10" height="10" fill="var(--ink)" stroke="var(--paper)" strokeWidth="1.5" />
          </>
        ) : (
          <>
            <path className="wf-plot-line is-accent" pathLength={1} style={at(0.15)} d="M78 72Q150 112 222 60" />
            <path className="wf-plot-line is-accent" pathLength={1} style={at(0.3)} d="M222 60Q236 104 186 124" />
            <path className="wf-plot-line is-accent" pathLength={1} style={at(0.45)} d="M78 72Q116 130 186 124" />
            <polygon className="wf-plot-fill" style={at(0.9)} points="62,44 238,36 256,136 78,148" fill={`url(#${hatch})`} />
            <path className="wf-plot-line" pathLength={1} style={at(0.85)} d="M62 44L238 36L256 136L78 148Z" />
            <path className="wf-plot-line" pathLength={1} style={at(1.3)} d="M-6 24H306" />
            <rect className="wf-plot-point" style={at(0.55)} x="73" y="67" width="11" height="11" fill="var(--ink)" stroke="var(--paper)" strokeWidth="1.5" />
            <rect className="wf-plot-point" style={at(0.7)} x="217" y="55" width="11" height="11" fill="var(--ink)" stroke="var(--paper)" strokeWidth="1.5" />
            <rect className="wf-plot-point" style={at(0.85)} x="181" y="119" width="11" height="11" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.5" />
          </>
        )}
      </svg>
    </div>
  );
}
