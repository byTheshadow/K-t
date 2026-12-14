const ALLOWED = new Set([
  'color',
  'background',
  'background-color',
  'border',
  'border-color',
  'border-width',
  'border-style',
  'border-radius',
  'padding',
  'font-size',
  'font-family',
  'font-weight',
  'letter-spacing',
  'line-height',
  'box-shadow',
  'opacity',
  'text-shadow',
]);

const FORBIDDEN = /url\s*\(|expression\s*\(|javascript:|@import|behavior\s*:|position\s*:\s*fixed|position\s*:\s*absolute/i;

export function sanitizeBubbleCss(raw: string): string {
  const source = raw.slice(0, 2000);
  if (FORBIDDEN.test(source)) return '';
  const decls: string[] = [];
  for (const chunk of source.split(';')) {
    const idx = chunk.indexOf(':');
    if (idx < 1) continue;
    const prop = chunk.slice(0, idx).trim().toLowerCase();
    const value = chunk.slice(idx + 1).trim();
    if (!ALLOWED.has(prop) || !value || FORBIDDEN.test(value)) continue;
    if (/[{}]|<\/|\*|\//.test(value)) continue;
    decls.push(`${prop}:${value}`);
  }
  return decls.slice(0, 16).join(';');
}
