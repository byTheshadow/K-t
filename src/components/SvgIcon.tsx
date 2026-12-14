type IconName = 'arrow' | 'plus' | 'minus' | 'close' | 'back' | 'spark' | 'image' | 'refresh' | 'grid' | 'paint' | 'gear' | 'door' | 'send';

export function SvgIcon({ name, className }: { name: IconName; className?: string }) {
  const cls = className ? `ui-svg-icon ${className}` : 'ui-svg-icon';
  switch (name) {
    case 'plus':
      return (
        <svg className={cls} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case 'minus':
      return (
        <svg className={cls} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M5 12h14" />
        </svg>
      );
    case 'close':
      return (
        <svg className={cls} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      );
    case 'back':
      return (
        <svg className={cls} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M19 12H5m7 7-7-7 7-7" />
        </svg>
      );
    case 'spark':
      return (
        <svg className={cls} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M12 2c.7 7.6 2.4 9.3 10 10-7.6.7-9.3 2.4-10 10-.7-7.6-2.4-9.3-10-10 7.6-.7 9.3-2.4 10-10Z" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'image':
      return (
        <svg className={cls} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <rect x="3" y="4" width="18" height="16" fill="none" />
          <circle cx="9" cy="10" r="1.6" fill="currentColor" stroke="none" />
          <path d="M4 17l5-5 4 4 3-3 4 4" />
        </svg>
      );
    case 'refresh':
      return (
        <svg className={cls} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M20 11a8 8 0 1 0 2 5.3M20 4v7h-7" />
        </svg>
      );
    case 'grid':
      return (
        <svg className={cls} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <rect x="4" y="4" width="6" height="6" />
          <rect x="14" y="4" width="6" height="6" />
          <rect x="4" y="14" width="6" height="6" />
          <rect x="14" y="14" width="6" height="6" />
        </svg>
      );
    case 'paint':
      return (
        <svg className={cls} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M5 19h6l8-8-6-6-8 8v6z" />
          <path d="M12 7l5 5" />
        </svg>
      );
    case 'gear':
      return (
        <svg className={cls} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="12" cy="12" r="3" />
          <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" />
        </svg>
      );
    case 'send':
      return (
        <svg className={cls} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      );
    case 'door':
      return (
        <svg className={cls} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M6 20V4h9l4 4v12H6z" />
          <path d="M15 4v4h4" />
          <circle cx="14" cy="13" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      );
    default:
      return (
        <svg className={cls} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M5 19 19 5M7 5h12v12" />
        </svg>
      );
  }
}
