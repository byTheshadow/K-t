import type { ReactNode } from 'react';
import type { TypingSkinId } from '../../data/db';
import { listTypingSkins } from '../../data/chatSettingsRepository';

type SkinRenderer = () => ReactNode;

const renderers = new Map<string, SkinRenderer>([
  [
    'wave',
    () => (
      <svg className="msg-typ-art" viewBox="0 0 48 24" aria-hidden="true">
        {[8, 16, 24, 32, 40].map((x, i) => (
          <rect key={x} x={x - 2} y="4" width="4" height="16" rx="2">
            <animate attributeName="height" values="6;16;6" dur="0.9s" begin={`${i * 0.08}s`} repeatCount="indefinite" />
            <animate attributeName="y" values="9;4;9" dur="0.9s" begin={`${i * 0.08}s`} repeatCount="indefinite" />
          </rect>
        ))}
      </svg>
    ),
  ],
  [
    'ink',
    () => (
      <svg className="msg-typ-art" viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="4" />
        <circle cx="16" cy="16" r="8" fill="none" strokeWidth="1.2">
          <animate attributeName="r" values="6;14" dur="1.4s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.8;0" dur="1.4s" repeatCount="indefinite" />
        </circle>
      </svg>
    ),
  ],
  [
    'typewriter',
    () => (
      <span className="msg-typ-caret" aria-hidden="true">
        ▍
      </span>
    ),
  ],
  [
    'pulse',
    () => (
      <svg className="msg-typ-art" viewBox="0 0 32 32" aria-hidden="true">
        <path d="M16 26s-9-6.4-9-12.2A5.4 5.4 0 0 1 16 10a5.4 5.4 0 0 1 9 3.8C25 19.6 16 26 16 26z">
          <animateTransform attributeName="transform" type="scale" values="1;1.12;1" dur="0.9s" additive="sum" repeatCount="indefinite" />
        </path>
      </svg>
    ),
  ],
  [
    'dots',
    () => (
      <span className="msg-typ-sq" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    ),
  ],
  [
    'scramble',
    () => <span className="msg-typ-scramble" aria-hidden="true">▒▓░</span>,
  ],
  [
    'reveal',
    () => (
      <span className="msg-typ-reveal" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
    ),
  ],
]);

export function registerTypingSkinArt(id: string, render: SkinRenderer) {
  renderers.set(id, render);
}

function Skin({ id }: { id: TypingSkinId }) {
  const known = listTypingSkins().some((item) => item.id === id) ? id : 'dots';
  const render = renderers.get(known) ?? renderers.get('dots');
  return <>{render?.()}</>;
}

export function TypingIndicator({
  skin,
  label,
}: {
  skin: TypingSkinId;
  label: string;
}) {
  return (
    <div className={'msg-typ is-' + skin} role="status" aria-live="polite">
      <Skin id={skin} />
      <span>{label}</span>
    </div>
  );
}
