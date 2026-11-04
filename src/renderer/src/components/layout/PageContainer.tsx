import type { ReactNode } from 'react';

interface Props { title: string; actions?: ReactNode; fit?: boolean; children?: ReactNode }

export function PageContainer({ title, actions, fit = false, children }: Props) {
  return (
    <main className="flex min-h-0 flex-1 flex-col px-8 pb-6 pt-5">
      <div className="mb-4 flex shrink-0 items-center justify-between gap-4">
        <h1 className="text-2xl tracking-tight">{title}</h1>
        {actions}
      </div>
      <div data-testid="page-body" className={`min-h-0 flex-1 ${fit ? 'overflow-hidden' : 'overflow-y-auto'}`}>{children}</div>
    </main>
  );
}
