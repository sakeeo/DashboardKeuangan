interface Props<T extends string> {
  ariaLabel: string;
  items: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
}

export function ChipGroup<T extends string>({ ariaLabel, items, value, onChange }: Props<T>) {
  return (
    <div role="group" aria-label={ariaLabel} className="flex flex-wrap gap-2.5">
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.value)}
            className={`inline-flex min-h-[40px] items-center rounded-full border px-4 text-sm font-semibold ${
              active ? 'border-fg bg-primary text-on-primary' : 'border-line bg-surface text-fg-subtle hover:border-fg hover:text-fg'}`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
