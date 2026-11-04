import { useLicense } from '@renderer/stores/license';
import { useNav } from '@renderer/stores/nav';
import type { LicenseView, ReadOnlyReason } from '@shared/license';

const READ_ONLY_TEXT: Record<ReadOnlyReason, string> = {
  trial_expired: 'Masa coba sudah berakhir. Data hanya bisa dibaca.',
  corrupt: 'Data lisensi rusak. Data hanya bisa dibaca.',
  inactive_brand: 'Paket Basic hanya bisa mengubah 1 usaha. Usaha ini hanya bisa dibaca.'
};

function bannerText(v: LicenseView | null): string | null {
  if (!v) return null;
  if (v.readOnly) return READ_ONLY_TEXT[v.readOnlyReason ?? 'trial_expired'];
  if (typeof v.trialDaysLeft === 'number' && v.trialDaysLeft <= 3) return `Masa coba tersisa ${v.trialDaysLeft} hari.`;
  return null;
}

export function LicenseBanner() {
  const view = useLicense((s) => s.view);
  const text = bannerText(view);
  if (!text) return null;
  return (
    <div role="status" className="flex shrink-0 items-center justify-between gap-4 border-b border-status-warning/40 bg-status-warning/15 px-5 py-2 text-[15px]">
      <span>{text}</span>
      <button type="button" className="shrink-0 font-semibold underline" onClick={() => useNav.getState().setPage('settings')}>Masukkan kunci lisensi</button>
    </div>
  );
}
