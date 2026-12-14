export function LocationSketch() {
  return (
    <svg className="msg-map" viewBox="0 0 280 160" aria-hidden="true">
      <rect className="land" width="280" height="160" />
      <ellipse className="park" cx="64" cy="48" rx="52" ry="36" />
      <ellipse className="park" cx="236" cy="128" rx="40" ry="28" />
      <path className="water" d="M-10 118C40 96 78 136 128 112c46-22 88 14 164-8v64H-10z" />
      <path className="road" d="M-10 72H88C112 72 118 90 148 90H300M88 72V170M148 90V20M210 90C210 40 248 28 290 28" />
      <path className="pin" d="M186 44c-7.2 0-13 5.7-13 12.8 0 9.6 13 23.2 13 23.2s13-13.6 13-23.2c0-7.1-5.8-12.8-13-12.8z" />
      <circle className="dot" cx="186" cy="56.5" r="4.2" />
    </svg>
  );
}
