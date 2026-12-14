export const STICKERS = [
  { id: 'dot', label: '点' },
  { id: 'ring', label: '环' },
  { id: 'slash', label: '斜' },
  { id: 'grid', label: '格' },
  { id: 'wave', label: '波' },
  { id: 'pin', label: '钉' },
] as const;

export type StickerId = (typeof STICKERS)[number]['id'];

export function StickerArt({ id }: { id: string }) {
  switch (id) {
    case 'ring':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="18" fill="none" stroke="currentColor" strokeWidth="3" />
        </svg>
      );
    case 'slash':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <path d="M18 46 46 18" fill="none" stroke="currentColor" strokeWidth="4" />
        </svg>
      );
    case 'grid':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <path d="M20 16v32M32 16v32M44 16v32M16 24h32M16 32h32M16 40h32" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      );
    case 'wave':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <path d="M10 34c8-12 12 12 20 0s12 12 24 0" fill="none" stroke="currentColor" strokeWidth="3" />
        </svg>
      );
    case 'pin':
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="26" r="10" fill="none" stroke="currentColor" strokeWidth="3" />
          <path d="M32 36v14" fill="none" stroke="currentColor" strokeWidth="3" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="8" fill="currentColor" />
        </svg>
      );
  }
}
