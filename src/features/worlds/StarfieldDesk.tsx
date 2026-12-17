import { useEffect, useRef } from 'react';
import { STAR_ACCENTS, type WorldTheme } from '../../services/theme/theme';
import { mountStarfield, type StarfieldHandle } from './starfieldSky';
import './starfield-desk.css';

export function StarfieldDesk({ theme }: { theme: WorldTheme }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<StarfieldHandle | null>(null);
  const glyphs = [...(theme.voidGlyphs || '虚空')].slice(0, 2);

  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const engine = mountStarfield(canvas, root, {
      density: theme.starDensity,
      rgb: STAR_ACCENTS[theme.starAccent].rgb,
      meteor: theme.starMeteor,
      reduced,
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setAccent(STAR_ACCENTS[theme.starAccent].rgb);
    engineRef.current?.setDensity(theme.starDensity);
    engineRef.current?.setMeteor(theme.starMeteor);
  }, [theme.starAccent, theme.starDensity, theme.starMeteor]);

  return (
    <div className="sf" ref={rootRef} aria-hidden="true">
      <canvas ref={canvasRef} className="sf-sky" />
      <div className="sf-bg">
        <div className="sf-aura" data-k="6" />
        <div className="sf-cloud c1" data-k="5" />
        <div className="sf-cloud c2" data-k="9" />
        <svg className="sf-planet" data-k="12" viewBox="0 0 100 100">
          <defs>
            <clipPath id="sf-pc">
              <circle cx="50" cy="50" r="48" />
            </clipPath>
          </defs>
          <circle className="disc" cx="50" cy="50" r="48" />
          <g className="wf" clipPath="url(#sf-pc)">
            <ellipse cx="50" cy="50" rx="48" ry="20.3" />
            <ellipse cx="50" cy="34.5" rx="45" ry="19" />
            <ellipse cx="50" cy="21.5" rx="36.8" ry="15.5" />
            <ellipse cx="50" cy="12" rx="24" ry="10.1" />
            <ellipse cx="50" cy="6.4" rx="8.4" ry="3.5" />
            <ellipse cx="50" cy="50" rx="18.4" ry="48" />
            <ellipse cx="50" cy="50" rx="34" ry="48" />
            <ellipse cx="50" cy="50" rx="44.3" ry="48" />
            <path d="M50 2V98" />
          </g>
        </svg>
        <div className="sf-vig" />
        <div className="sf-scan" />
      </div>
      <section className="sf-subject" data-k="14">
        <svg className="sf-ring back" viewBox="0 0 200 200">
          <g transform="rotate(-14 100 100)">
            <g clipPath="url(#sf-cb)">
              <use href="#sf-rr" />
            </g>
            <circle className="sat" r="2.3">
              <animateMotion dur="44s" repeatCount="indefinite">
                <mpath href="#sf-orb" />
              </animateMotion>
            </circle>
          </g>
        </svg>
        <div className="sf-title">
          {glyphs.map((ch, index) => (
            <span key={`${ch}${index}`} className="ch" data-c={ch}>
              {ch}
            </span>
          ))}
        </div>
        <svg className="sf-ring front" viewBox="0 0 200 200">
          <g transform="rotate(-14 100 100)">
            <g clipPath="url(#sf-cf)">
              <use href="#sf-rr" />
            </g>
            <circle className="sat" r="2.3">
              <animateMotion dur="44s" repeatCount="indefinite">
                <mpath href="#sf-orb" />
              </animateMotion>
            </circle>
          </g>
        </svg>
        <i className="sf-cr tl" />
        <i className="sf-cr tr" />
        <i className="sf-cr bl" />
        <i className="sf-cr br" />
        <svg className="sf-note o tick" style={{ left: 'calc(28 * var(--s))', top: 'calc(6 * var(--s))', width: 'calc(26 * var(--s))' }} viewBox="0 0 40 40">
          <circle cx="20" cy="20" r="12" />
          <path d="M0 20h40M20 0v40" />
          <rect x="18" y="18" width="4" height="4" fill="#fff" stroke="none" />
        </svg>
        <svg className="sf-note flare" style={{ right: 'calc(44 * var(--s))', top: 0, width: 'calc(62 * var(--s))', height: 'calc(62 * var(--s))' }}>
          <use href="#sf-sp" width="100%" height="100%" />
        </svg>
        <div className="sf-note whisper" style={{ left: 'calc(26 * var(--s))', bottom: 'calc(58 * var(--s))' }}>
          nothing, yet.
        </div>
        <div className="sf-note mi" style={{ left: 'calc(28 * var(--s))', bottom: 'calc(8 * var(--s))' }}>
          注释 01 · 尚无居民
          <br />
          注释 02 · 尚无事件
        </div>
      </section>
      <svg width="0" height="0" className="sf-defs" aria-hidden="true">
        <defs>
          <symbol id="sf-sp" viewBox="0 0 100 100">
            <path d="M50 0C53 38 62 47 100 50 62 53 53 62 50 100 47 62 38 53 0 50 38 47 47 38 50 0Z" />
          </symbol>
          <path id="sf-rp" fillRule="evenodd" d="M6 100a94 30 0 1 0 188 0a94 30 0 1 0 -188 0Z M26 100a74 20 0 1 0 148 0a74 20 0 1 0 -148 0Z" />
          <path id="sf-orb" d="M16 100a84 25 0 1 0 168 0a84 25 0 1 0 -168 0Z" />
          <clipPath id="sf-cb">
            <rect x="-60" y="-60" width="320" height="160" />
          </clipPath>
          <clipPath id="sf-cf">
            <rect x="-60" y="100" width="320" height="160" />
          </clipPath>
          <g id="sf-rr">
            <g className="rk">
              <use href="#sf-rp" y="3" />
              <use href="#sf-rp" y="6" />
              <use href="#sf-rp" y="9" />
            </g>
            <use href="#sf-rp" className="rf" />
          </g>
        </defs>
      </svg>
    </div>
  );
}
