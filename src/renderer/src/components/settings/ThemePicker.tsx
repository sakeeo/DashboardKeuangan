import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { useTheme, type ThemePref } from '@renderer/theme/theme';

const ITEMS: { value: ThemePref; label: string }[] = [
  { value: 'system', label: 'Ikuti perangkat' }, { value: 'light', label: 'Terang' }, { value: 'dark', label: 'Gelap' }
];

export function ThemePicker() {
  const pref = useTheme((s) => s.pref);
  const setPref = useTheme((s) => s.setPref);
  return (
    <section aria-labelledby="theme-t" className="rounded-xl border border-line bg-surface shadow-card p-5">
      <h2 id="theme-t" className="text-lg">Tampilan</h2>
      <p className="mb-4 text-sm text-fg-muted">Pilih tema terang atau gelap. Pilihan disimpan di perangkat ini.</p>
      <ChipGroup ariaLabel="Tema tampilan" items={ITEMS} value={pref} onChange={setPref} />
    </section>
  );
}
