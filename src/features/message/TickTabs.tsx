import { LayoutGroup, motion, useReducedMotion } from 'motion/react';

export type TickItem = { id: string; label: string };

export function TickTabs({
  value,
  items,
  onChange,
  label,
}: {
  value: string;
  items: TickItem[];
  onChange: (id: string) => void;
  label: string;
}) {
  const reduce = useReducedMotion();
  return (
    <LayoutGroup id={label}>
      <div className="msg-ticks" role="tablist" aria-label={label}>
        {items.map((item) => {
          const on = value === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              data-id={item.id}
              aria-selected={on}
              className={on ? 'is-on' : ''}
              onClick={() => onChange(item.id)}
            >
              {item.label}
              {on ? (
                <motion.i
                  layoutId={reduce ? undefined : `${label}-tick`}
                  className="msg-tick"
                  transition={{ type: 'spring', stiffness: 520, damping: 38, mass: 0.6 }}
                />
              ) : null}
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}
