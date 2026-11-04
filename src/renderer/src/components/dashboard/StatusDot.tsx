const TONE = { ok: 'bg-status-success', soon: 'bg-status-warning', late: 'bg-status-error' } as const;

/** Titik status Design System v2 (bagian 7.5). Wajib berjudul agar tidak bergantung pada warna saja. */
export function StatusDot({ tone, title }: { tone: keyof typeof TONE; title: string }) {
  return <span role="img" aria-label={title} title={title} className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full bg-surface-2"><span className={`h-[9px] w-[9px] rounded-full ${TONE[tone]}`} /></span>;
}
