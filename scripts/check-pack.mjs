import { existsSync } from 'node:fs';

const need = [
  'dist/win-unpacked/Kerabat Jurnal.exe',
  'dist/win-unpacked/resources/app.asar.unpacked/node_modules/better-sqlite3/prebuilds/win32-x64.node'
];
const missing = need.filter((p) => !existsSync(p));
if (missing.length) { console.error('Hasil pengemasan tidak lengkap:\n' + missing.map((m) => ' - ' + m).join('\n')); process.exit(1); }
console.log('OK: exe dan prebuild N-API better-sqlite3 (win32-x64) ada di hasil kemasan');
