export function backupStatus(lastSuccessAt: Date | null, now: Date): { tone: 'ok' | 'warn' | 'none'; text: string } {
  if (!lastSuccessAt) return { tone: 'none', text: 'Belum pernah dicadangkan' };
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.round((day(now) - day(lastSuccessAt)) / 86_400_000);
  const hm = `${String(lastSuccessAt.getHours()).padStart(2, '0')}.${String(lastSuccessAt.getMinutes()).padStart(2, '0')}`;
  if (days <= 0) return { tone: 'ok', text: `Dicadangkan hari ini, ${hm}` };
  if (days === 1) return { tone: 'ok', text: `Dicadangkan kemarin, ${hm}` };
  if (days <= 7) return { tone: 'ok', text: `Dicadangkan ${days} hari lalu` };
  return { tone: 'warn', text: `Sudah ${days} hari belum dicadangkan` };
}
