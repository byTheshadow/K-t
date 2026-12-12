import type { CSSProperties } from 'react';

/** 把动画延迟写成 CSS 变量，交给样式表的 --d 使用。 */
function at(seconds: number): CSSProperties {
  return { '--d': `${seconds}s` } as CSSProperties;
}

const STAR_PATH = 'M50 0C53 38 62 47 100 50 62 53 53 62 50 100 47 62 38 53 0 50 38 47 47 38 50 0Z';

/**
 * 页面底层的平面构成装饰场：对齐 `意识之海_创造世界_原型_v2.html` 的半调角、结构框线、
 * 裁切角标、四芒星、轨迹曲线与侧边竖排字标。
 * 纯粹作为视觉语言，不承载教学文字，也不参与可访问性树。
 */
export function WorldForgeAmbience({ vertLabel = 'SEA OF CONSCIOUSNESS // WORLD FORGE' }: { vertLabel?: string }) {
  return (
    <>
      <div className="wf-ambient" aria-hidden="true">
        <div className="wf-dht wf-dht-top" />
        <div className="wf-dht wf-dht-bottom" />

        <svg className="wf-ambient-svg" viewBox="0 0 1200 900" preserveAspectRatio="xMidYMid slice" focusable="false">
          <g>
            <polygon className="wf-plane" points="118,158 356,110 316,248 82,284" />
            <polygon className="wf-plane wf-plane-solid" points="822,208 1078,150 1038,308 782,348" />
            <path className="wf-geo" d="M42 410L1130 338" />
            <path className="wf-geo wf-geo-accent" d="M90 520L1090 438" />
            <path className="wf-geo" d="M262 34L528 822M572 12L828 762" />
            <circle className="wf-node" cx="274" cy="222" r="6" />
            <circle className="wf-node wf-node-hollow" cx="876" cy="280" r="6" />
            <circle className="wf-node" cx="710" cy="620" r="4.5" />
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

        <div className="wf-dfr" style={{ right: '7%', top: '20%', width: '15%', height: '26%' }} />
        <div className="wf-dfr" style={{ right: '3%', top: '14%', width: '22%', height: '34%' }} />
        <div className="wf-dvl" style={{ right: '15%', top: 0, height: '30%' }} />
        <div className="wf-dvl" style={{ right: '2.4%', bottom: 0, height: '24%' }} />

        <svg className="wf-dst" style={{ '--s': '52px', right: '11%', top: '38%' } as CSSProperties} viewBox="0 0 100 100" focusable="false">
          <path d={STAR_PATH} />
        </svg>
        <svg className="wf-dst is-accent" style={{ '--s': '20px', left: '49%', top: '10%', animationDelay: '-2s' } as CSSProperties} viewBox="0 0 100 100" focusable="false">
          <path d={STAR_PATH} />
        </svg>
        <svg className="wf-dst" style={{ '--s': '28px', left: '2.4%', bottom: '14%', animationDelay: '-1s' } as CSSProperties} viewBox="0 0 100 100" focusable="false">
          <path d={STAR_PATH} />
        </svg>

        <i className="wf-dcm a" />
        <i className="wf-dcm b" />
        <i className="wf-dcm c" />
        <i className="wf-dcm d" />
      </div>

      <div className="wf-dvert" aria-hidden="true">
        {vertLabel}
      </div>
      <div className="wf-grain" aria-hidden="true" />
    </>
  );
}

const HATCH_ID = { world: 'wf-hatch-world', people: 'wf-hatch-people' } as const;

type PlotDirection = keyof typeof HATCH_ID;

/** 方向卡内的几何构成小图：仅表现创造顺序，不做概念教学。 */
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
