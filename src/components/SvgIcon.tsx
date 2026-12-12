type IconName = 'arrow' | 'plus' | 'minus' | 'close' | 'back' | 'spark' | 'image' | 'refresh';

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
    default:
      return (
        <svg className={cls} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M5 19 19 5M7 5h12v12" />
        </svg>
      );
  }
}
