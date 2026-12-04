type IconName = 'arrow' | 'plus' | 'back';

export function SvgIcon({ name }: { name: IconName }) {
  if (name === 'plus') return <svg className="ui-svg-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>;
  if (name === 'back') return <svg className="ui-svg-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m7 7-7-7 7-7" /></svg>;
  return <svg className="ui-svg-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 19 5M7 5h12v12" /></svg>;
}
