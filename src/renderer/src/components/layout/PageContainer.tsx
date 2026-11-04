import type { ReactNode } from 'react';

interface Props { title: string; subtitle?: string; actions?: ReactNode; /** Menggantikan baris judul bawaan (mis. header dashboard). */ header?: ReactNode; fit?: boolean; children?: ReactNode }

export function PageContainer({ title, subtitle, actions, header, fit = false, children }: Props) {
  return (
    <main className="flex min-h-0 flex-1 flex-col px-4 pb-5 pt-4 lg:px-7 lg:pb-6 lg:pt-5">
      {header ?? (
        <div className="mb-5 flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div className="min-w-0">
            <h1 className="text-xl tracking-tight lg:text-2xl">{title}</h1>
            {subtitle && <p className="mt-0.5 text-sm text-fg-muted">{subtitle}</p>}
          </div>
          {actions}
        </div>
      )}
      <div data-testid="page-body" className={`min-h-0 flex-1 ${fit ? 'overflow-hidden max-lg:overflow-y-auto' : 'overflow-y-auto'}`}>{children}</div>
    </main>
  );
}
