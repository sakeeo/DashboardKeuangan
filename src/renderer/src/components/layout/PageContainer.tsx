import type { ReactNode } from 'react';

interface Props { title: string; subtitle?: string; actions?: ReactNode; /** Menggantikan baris judul bawaan (mis. header dashboard). */ header?: ReactNode; fit?: boolean; children?: ReactNode }

/** Kepala halaman + area isi Design System v2 (bagian 6.3 dan 6.4). */
export function PageContainer({ title, subtitle, actions, header, children }: Props) {
  return (
    <main className="flex min-h-0 flex-1 flex-col px-4 pb-5 pt-1 lg:px-6 lg:pb-6">
      {header ?? (
        <div className="mb-4 flex shrink-0 flex-wrap items-start justify-between gap-x-4 gap-y-3">
          <div className="min-w-0">
            <h1 className="text-[26px] leading-tight tracking-tight">{title}</h1>
            {subtitle && <p className="mt-0.5 text-[13px] text-fg-muted">{subtitle}</p>}
          </div>
          {actions}
        </div>
      )}
      <div data-testid="page-body" className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </main>
  );
}
