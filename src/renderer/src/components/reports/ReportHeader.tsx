import { headerLines } from '@main/services/export/header';
import type { BusinessHeader } from '@shared/types';

/** Kop laporan di layar: logo, nama usaha, alamat dan kontak (dari profil usaha). */
export function ReportHeader({ header, title, periodLabel }: { header: BusinessHeader; title: string; periodLabel: string }) {
  const { name, lines } = headerLines(header);
  return (
    <div className="mb-3 flex shrink-0 items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        {header.logoDataUrl && <img src={header.logoDataUrl} alt="Logo usaha" className="h-12 w-12 shrink-0 rounded-md object-contain" />}
        <div className="min-w-0">
          <b className="block truncate font-headline text-base">{name}</b>
          {lines.map((l) => <span key={l} className="block truncate text-[13px] text-fg-muted">{l}</span>)}
        </div>
      </div>
      <div className="shrink-0 text-right"><b className="block font-headline text-lg">{title}</b><span className="text-[13px] text-fg-muted">{periodLabel}</span></div>
    </div>
  );
}
