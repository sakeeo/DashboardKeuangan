interface Props<T extends string> {
  ariaLabel: string;
  items: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
}

export function ChipGroup<T extends string>({ ariaLabel, items, value, onChange }: Props<T>) {
  return (
    <div role="group" aria-label={ariaLabel} className="flex flex-wrap gap-2">
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.value)}
            className={`inline-flex min-h-[40px] items-center rounded-full border px-4 text-sm font-semibold ${
              active ? 'border-navy bg-navy text-white' : 'border-slate-border bg-surface text-slate-subtle hover:border-navy hover:text-navy'}`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
