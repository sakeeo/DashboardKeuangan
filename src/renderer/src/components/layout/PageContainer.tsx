import type { ReactNode } from 'react';

export function PageContainer({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <main className="flex-1 overflow-y-auto p-8">
      <div className="mx-auto max-w-[1180px]">
        <h1 className="mb-6 text-[28px] tracking-tight">{title}</h1>
        {children}
      </div>
    </main>
  );
}
