import { useEffect, useId, useState } from 'react';
import { formatThousands, parseAmount } from '@renderer/lib/amount-input';

interface Props {
  label: string;
  value: number;
  onChange: (amount: number) => void;
  error?: string;
  id?: string;
  autoFocus?: boolean;
}

export function CurrencyInput({ label, value, onChange, error, id, autoFocus }: Props) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errId = `${inputId}-err`;
  const [text, setText] = useState(value ? formatThousands(String(value)) : '');

  useEffect(() => {
    setText((cur) => (parseAmount(cur) === value ? cur : value ? formatThousands(String(value)) : ''));
  }, [value]);

  return (
    <div>
      <label htmlFor={inputId} className="mb-2 block text-[15px] font-semibold">{label}</label>
      <div className={`flex h-[68px] items-center rounded-md border-2 px-4 transition-shadow focus-within:border-navy focus-within:shadow-[0_0_0_4px_rgba(15,23,42,0.08)] ${
        error ? 'border-status-error shadow-[0_0_0_4px_rgba(239,68,68,0.1)]' : 'border-slate-border'}`}>
        <span className="mr-2.5 font-mono text-[22px] text-slate-secondary" aria-hidden="true">Rp</span>
        <input
          id={inputId}
          inputMode="numeric"
          autoComplete="off"
          autoFocus={autoFocus}
          placeholder="0"
          value={text}
          aria-describedby={error ? errId : undefined}
          aria-invalid={error ? true : undefined}
          onChange={(e) => {
            const f = formatThousands(e.target.value);
            setText(f);
            onChange(parseAmount(f));
          }}
          className="w-full bg-transparent font-mono text-[30px] font-semibold text-navy outline-none"
        />
      </div>
      {error && <div id={errId} role="alert" className="mt-1.5 text-[13px] font-medium text-status-error">{error}</div>}
    </div>
  );
}
