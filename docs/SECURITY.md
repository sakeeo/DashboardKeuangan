# Kebijakan Keamanan & Privasi (SECURITY.md)
## Kerabat Finance

**Klasifikasi Data:** Data Finansial Bisnis Rahasia (*Confidential Business Financial Data*)  
**Prinsip Desain Keamanan:** Zero-Trust IPC, Defense in Depth, Prinsip Hak Akses Terkecil (*Least Privilege*), Privasi Penuh Tanpa Telemetri.

---

## 1. Keamanan Proses Electron (Process Isolation & Sandbox)

Aplikasi desktop berbasis Electron memiliki potensi risiko keamanan jika konfigurasi proses browser tidak dikunci dengan benar. Aplikasi ini menerapkan pedoman resmi *Electron Security Best Practices*:

| Parameter Konfigurasi | Nilai | Tujuan Keamanan |
|---|---|---|
| `contextIsolation` | `true` | Memisahkan konteks eksekusi JavaScript antara Preload script dan kode UI Renderer guna mencegah injeksi skrip berbahaya (*Prototype Pollution*). |
| `nodeIntegration` | `false` | Menonaktifkan akses modul bawaan Node.js (`fs`, `child_process`, `net`) langsung dari halaman renderer/UI. |
| `sandbox` | `true` | Mengisolasi proses render dalam sandbox OS tingkat peramban Chromium. |
| `webSecurity` | `true` | Mencegah pemuatan skrip lintas domain yang tidak sah dan penonaktifan Same-Origin Policy. |
| `allowRunningInsecureContent`| `false` | Mencegah konten HTTP dimuat dalam konteks aman. |

### 1.1 Content Security Policy (CSP)
Setiap halaman HTML aplikasi menerapkan header CSP ketat pada tag `<head>`:

```html
<meta http-equiv="Content-Security-Policy" content="
  default-src 'self';
  script-src 'self';
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: local-file:;
  font-src 'self' data:;
  connect-src 'none';
">
```
*Catatan:* `connect-src 'none'` memastikan bahwa antarmuka UI sama sekali tidak dapat mengirimkan data finansial keluar melalui `fetch()`, `XMLHttpRequest`, atau `WebSocket`.

---

## 2. Validasi Jembatan IPC (Zero-Trust IPC Bridge)

Semua instruksi dari UI menuju Main Process harus melewati validasi skema bertipe ketat menggunakan **Zod** di lapisan Electron Main Process sebelum dieksekusi oleh service.

```text
[Renderer UI] ──(payload mentah)──▶ [Preload Bridge] ──▶ [Main IPC Handler]
                                                                │
                                                        [Zod Schema Parse]
                                                                │
                                                ┌───────────────┴───────────────┐
                                                ▼                               ▼
                                         [Payload Valid]               [Payload Tidak Valid]
                                                │                               │
                                     [Application Service]               [Tolak & Catat Log]
```

### 2.1 Pola Handler IPC yang Aman
```typescript
// Contoh implementasi handler yang aman dari manipulasi input
ipcMain.handle('transaction:create', async (_event, rawInput: unknown) => {
  // 1. Validasi struktur dan tipe data secara ketat
  const parseResult = CreateTransactionSchema.safeParse(rawInput);
  if (!parseResult.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Parameter transaksi tidak valid.',
        details: parseResult.error.flatten(),
      },
    };
  }

  // 2. Eksekusi logika bisnis dengan payload yang sudah tersanitasi
  try {
    const transaction = await transactionService.createTransaction(parseResult.data);
    return { success: true, data: transaction };
  } catch (err: any) {
    return {
      success: false,
      error: {
        code: err.code || 'INTERNAL_ERROR',
        message: err.message,
      },
    };
  }
});
```

---

## 3. Pencegahan SQL Injection & Integritas Basis Data

1. **Parameterised Statements Wajib:**  
   Penggunaan *string interpolation* atau penggabungan string (`+`, `${...}`) ke dalam kueri SQL dilarang keras. Semua kueri ke SQLite wajib menggunakan parameter tanda tanya (`?`) atau nama parameter (`@param`) melalui *Prepared Statements* `better-sqlite3`.
   
   ```typescript
   // ❌ DILARANG KERAS (Rentan SQL Injection):
   // db.prepare(`SELECT * FROM accounts WHERE code = '${code}'`).get();

   // ✅ WAJIB DIGUNAKAN (Aman):
   const stmt = db.prepare('SELECT * FROM accounts WHERE business_id = ? AND code = ?');
   const account = stmt.get(businessId, code);
   ```

2. **Transaksi Database Atomik (ACID):**  
   Setiap operasi pencatatan jurnal multi-baris dijalankan di dalam blok transaksi terproteksi:
   ```typescript
   const postJournalTx = db.transaction((entry, lines) => {
     insertEntryStmt.run(entry);
     for (const line of lines) {
       insertLineStmt.run(line);
     }
   });
   postJournalTx(entryData, lineData);
   ```

---

## 4. Keamanan Penyimpanan Data Lokal & Kredensial

1. **Lokasi Penyimpanan Database:**  
   Database `kerabat_finance.db` **tidak boleh disimpan di direktori instalasi aplikasi** (`Program Files`) karena memerlukan hak administrator dan berisiko terhapus saat pembaruan versi. Database disimpan di direktori profil pengguna resmi:
   ```typescript
   import { app } from 'electron';
   import path from 'path';

   const dbPath = path.join(app.getPath('userData'), 'kerabat_finance.db');
   ```

2. **Penyimpanan Password Aplikasi:**  
   Jika pengguna mengaktifkan proteksi PIN/Password aplikasi, password tidak pernah disimpan dalam bentuk teks polos (*plaintext*). Sistem menggunakan algoritma hashing aman **Argon2id** atau **bcrypt** (faktor kerja minimal 12).

3. **Enkripsi Berkas Cadangan (Backup Encryption):**  
   Ketika pengguna memilih opsi "Backup Terenkripsi", berkas cadangan dienkripsi menggunakan algoritma standar industri **AES-256-GCM** dengan derivasi kunci berbasis PBKDF2/Argon2 dari kata sandi yang ditentukan pengguna.

---

## 5. Privasi Finansial Pengguna

- **100% Offline-First:** Aplikasi tidak memerlukan registrasi akun cloud, koneksi server jarak jauh, atau pelacak analitik pihak ketiga (seperti Google Analytics / Sentry Cloud).
- **Kedaulatan Data Penuh:** Seluruh riwayat transaksi, identitas pelanggan/vendor, serta angka omzet bisnis berada seutuhnya di hard drive lokal milik pengguna.

## Lisensi

- Kunci lisensi ditandatangani Ed25519. Aplikasi hanya menyimpan kunci publik dan memverifikasi tanpa internet.
- Kunci privat tidak pernah masuk repositori atau installer.
- `KERABAT_TEST_LICENSE_PUBLIC_KEY` hanya berlaku bila `app.isPackaged` bernilai false, untuk E2E.
- Hak akses ditegakkan di router IPC, bukan di renderer.
- Batasan yang diterima: menghapus `license.json` mengulang trial, aplikasi yang di-patch bisa melewati pemeriksaan, dan kunci bisa dibagikan.
