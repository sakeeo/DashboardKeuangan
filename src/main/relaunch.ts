export interface RelaunchDeps {
  devServerUrl: string | undefined;
  notifyDevRestart(): void;
  relaunch(): void;
  exit(): void;
}

/**
 * Memulai ulang aplikasi untuk ganti usaha, reset data, atau pemulihan cadangan.
 * `npm run dev` berhenti saat Electron keluar, jadi relaunch di mode dev memuat URL dev server yang sudah mati
 * dan menghasilkan jendela putih. Di mode dev, aplikasi keluar dan meminta pengembang menjalankan ulang.
 */
export function relaunchApp(deps: RelaunchDeps): void {
  if (deps.devServerUrl) deps.notifyDevRestart();
  else deps.relaunch();
  deps.exit();
}
