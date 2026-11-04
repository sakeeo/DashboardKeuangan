# Protokol Cadangan & Pemulihan (BACKUP_AND_RECOVERY.md)
## Kerabat Finance

**Tujuan:** Mencegah kehilangan data finansial akibat kerusakan perangkat keras, mati listrik mendadak, atau serangan perangkat perusak (*ransomware*).  
**Standar Keandalan:** RPO (*Recovery Point Objective*) < 24 Jam, RTO (*Recovery Time Objective*) < 5 Menit.

---

## 1. Mekanisme Pencadangan Aman (Safe SQLite Backup)

### 1.1 Masalah Pencadangan Konvensional
Menyalin berkas SQLite (`kerabat_finance.db`) menggunakan perintah sistem berkas biasa (`copy` / `fs.copyFile`) saat aplikasi sedang berjalan sangat berisiko:
- Mode WAL (*Write-Ahead Logging*) menyimpan transaksi terbaru di berkas `kerabat_finance.db-wal`. Jika hanya berkas `.db` yang disalin, data terbaru akan hilang.
- Jika ada proses penulisan bersamaan saat file disalin, file hasil salinan dapat berstatus korup (*torn pages*).

### 1.2 Solusi: SQLite Online Backup API
Aplikasi menggunakan metode cadangan resmi dari driver `better-sqlite3`:

```typescript
// src/main/services/backup.service.ts
import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export async function createSafeBackup(db: Database.Database, destinationDir: string): Promise<string> {
  // 1. Paksa checkpoint WAL ke database utama
  db.pragma('wal_checkpoint(TRUNCATE)');

  // 2. Buat nama berkas berstempel waktu
  const timestamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '_').split('.')[0];
  const backupFileName = `${businessSlug}_backup_${timestamp}.db`;
  const backupFilePath = path.join(destinationDir, backupFileName);

  // 3. Eksekusi SQLite Online Backup API
  await db.backup(backupFilePath);

  // 4. Hitung dan simpan Checksum SHA-256 untuk verifikasi integritas
  const fileBuffer = fs.readFileSync(backupFilePath);
  const hash = crypto.createHash('sha256').update(fileBuffer).digest('hex');

  // 5. Catat riwayat ke tabel backup_history
  db.prepare(`
    INSERT INTO backup_history (id, file_path, file_size, backup_type, status, checksum)
    VALUES (?, ?, ?, 'MANUAL', 'SUCCESS', ?)
  `).run(crypto.randomUUID(), backupFilePath, fileBuffer.length, hash);

  return backupFilePath;
}
```

---

## 2. Verifikasi Integritas Cadangan (Integrity Check)

Sebelum berkas cadangan dianggap sah atau sebelum berkas tersebut digunakan untuk proses pemulihan (*restore*), sistem wajib menjalankan pemeriksaan integritas fisik SQLite:

```typescript
export function verifyDatabaseIntegrity(candidateFilePath: string): boolean {
  try {
    const tempDb = new Database(candidateFilePath, { readonly: true });
    
    // Jalankan pemeriksaan integritas menyeluruh
    const result = tempDb.pragma('integrity_check') as Array<{ integrity_check: string }>;
    tempDb.close();

    // Database sehat akan mengembalikan baris tunggal: [{ integrity_check: 'ok' }]
    return result.length === 1 && result[0].integrity_check === 'ok';
  } catch (error) {
    console.error('Integrity check failed:', error);
    return false;
  }
}
```

---

## 3. Alur Kerja Pemulihan Data (Disaster Recovery Workflow)

Proses pemulihan (*restore*) menggantikan database aktif dengan berkas cadangan. Alur ini harus terlindungi secara aman agar tidak menyebabkan aplikasi kehilangan data yang sedang aktif jika berkas pemulihannya ternyata rusak:

```mermaid
sequenceDiagram
    autonumber
    actor User as Pengguna
    participant Service as Backup & Recovery Service
    participant ActiveDB as Database Aktif
    participant Candidate as File Backup Pilihan
    participant Storage as Sistem Berkas Disk

    User->>Service: Pilih File Backup & Konfirmasi Pemulihan
    Service->>Candidate: verifyDatabaseIntegrity(candidateFile)
    
    alt File Rusak / Bukan SQLite Valid
        Candidate-->>Service: integrity_check != 'ok'
        Service-->>User: Gagalkan Proses: File Cadangan Korup / Tidak Sah
    else File Sehat
        Candidate-->>Service: integrity_check == 'ok'
        Service->>ActiveDB: Tutup Koneksi Aktif (db.close())
        Service->>Storage: Buat Salinan Darurat Database Saat Ini (.pre_restore_backup)
        Service->>Storage: Gantikan kerabat_finance.db dengan File Pilihan
        Service->>ActiveDB: Buka Ulang Koneksi Database Baru
        Service->>ActiveDB: Jalankan Migrator (schema_migrations check)
        Service-->>User: Sukses! Aplikasi Memuat Ulang Data Pulih
    end
```

---

## 4. Skenario Penanganan Bencana (Recovery Playbooks)

### Skenario A: Komputer Mati Listrik Mendadak saat Input Transaksi
- **Penyebab:** Tegangan listrik terputus mendadak saat transaksi disimpan.
- **Mekanisme Perlindungan:** SQLite WAL secara otomatis memulihkan transaksi yang belum selesai saat koneksi dibuka kembali. Operasi yang belum sempat di-`COMMIT` akan di-rollback ke kondisi konsisten terakhir secara otomatis tanpa intervensi manual.

### Skenario B: Hard Disk Mengalami Bad Sector pada Database Aktif
- **Gejala:** Aplikasi memunculkan galat `SQLITE_CORRUPT`.
- **Langkah Pemulihan:**
  1. Pengguna membuka aplikasi dan memilih menu "Buka Cadangan Darurat".
  2. Sistem mencari berkas cadangan terbaru di folder `AppData/Backup` yang lolos `integrity_check`.
  3. Sistem memulihkan data dari salinan cadangan terakhir yang valid.

### Skenario C: Pencadangan Terjadwal (Automated Daily Backup)
- Aplikasi secara otomatis melakukan backup senyap (*silent backup*) saat pengguna keluar dari aplikasi (*on window close*), dibatasi maksimal 1 kali per hari kerja.
- Sistem mempertahankan 30 berkas cadangan terakhir dan secara otomatis membersihkan cadangan lama untuk menghemat kapasitas hard drive pengguna.
