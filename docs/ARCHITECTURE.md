# Arsitektur Sistem (ARCHITECTURE.md)
## UMKM Finance Desktop

**Platform:** Electron + React + TypeScript + SQLite  
**Pola Arsitektur:** Modular Monolith (Layered Hexagonal / Clean Architecture)  
**Prinsip Utama:** Single Source of Truth, Offline-First, Kepatuhan Double-Entry

---

## 1. Ikhtisar Arsitektur Tingkat Tinggi

Aplikasi ini mengadopsi pola **Modular Monolith** dengan pembagian tanggung jawab yang ketat antar layer. Proses renderer (UI) sepenuhnya terisolasi dari sistem operasi dan database fisik melalui jembatan IPC (*Inter-Process Communication*) yang aman dan divalidasi.

```text
┌────────────────────────────────────────────────────────────────────────┐
│                        REACT RENDERER PROCESS                          │
│  ┌───────────────┐  ┌───────────────┐  ┌─────────────┐  ┌───────────┐  │
│  │   Dashboard   │  │ Transactions  │  │ Accounting  │  │  Reports  │  │
│  └───────┬───────┘  └───────┬───────┘  └──────┬──────┘  └─────┬─────┘  │
│          └──────────────────┼─────────────────┴───────────────┘        │
│                             ▼                                          │
│                    Zustand / TanStack Query                            │
│                             │                                          │
│                             ▼ (window.api.invoke)                      │
├─────────────────────────────┼──────────────────────────────────────────┤
│                       PRELOAD SCRIPT                                   │
│  contextBridge.exposeInMainWorld('api', { ...typedChannels })         │
├─────────────────────────────┼──────────────────────────────────────────┤
│                   ELECTRON MAIN PROCESS                                │
│                             ▼                                          │
│                     IPC Router & Dispatcher                            │
│                             │                                          │
│                             ▼ (Zod Input Validation)                   │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │                       APPLICATION SERVICES                       │  │
│  │  ┌───────────────────────┐       ┌────────────────────────────┐  │  │
│  │  │ Transaction Service   │──────▶│ Accounting & Posting Engine│  │  │
│  │  └───────────────────────┘       └──────────────┬─────────────┘  │  │
│  │  ┌───────────────────────┐                      │                │  │
│  │  │ Settlement Service    │──────────────────────┤                │  │
│  │  └───────────────────────┘                      │                │  │
│  │  ┌───────────────────────┐                      ▼                │  │
│  │  │ Reporting Service     │◀──────[ SOURCE OF TRUTH: JOURNALS ]   │  │
│  │  └───────────────────────┘                                       │  │
│  │  ┌───────────────────────┐       ┌────────────────────────────┐  │  │
│  │  │ Backup Service        │       │ Period Closing Service     │  │  │
│  │  └───────────────────────┘       └────────────────────────────┘  │  │
│  └─────────────────────────────────────────────────┬────────────────┘  │
│                                                    │                   │
│                                                    ▼                   │
│                          DATABASE ACCESS LAYER                         │
│                    (better-sqlite3 + WAL + Migrations)                 │
│                                                    │                   │
├────────────────────────────────────────────────────┼───────────────────┤
│                     SISTEM BERKAS & DATABASE       ▼                   │
│                  C:\Users\<user>\AppData\Roaming\umkm_finance.db        │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Prinsip Arsitektur Utama (Core Architectural Principles)

### 2.1 Single Source of Truth (Satu Sumber Kebenaran)
**Masalah Umum:** Banyak aplikasi mencatat total transaksi pada tabel `transactions` dan secara terpisah menyimpan mutasi akun atau jurnal. Ketika terjadi kesalahan input atau pembatalan, saldo kas di dashboard tidak cocok dengan laporan laba rugi atau neraca.

**Solusi Arsitektur:**
1. Tabel `transactions`, `invoices`, dan `bills` **hanya berfungsi sebagai dokumen sumber (*source documents*)**.
2. Seluruh metrik keuangan, saldo akun, laporan laba rugi, neraca, dan arus kas dihitung **secara eksklusif dari `journal_entries` dan `journal_lines` yang berstatus `POSTED`**.
3. Dashboard tidak pernah menghitung agregasi dari tabel `transactions` secara mentah.

```text
[Transaksi Pengguna] 
       │
       ▼
[Dokumen Sumber] (transactions / invoices)
       │
       ▼ (Atomic Database Transaction)
[Accounting Engine] ─── Validasi: Debit = Kredit & Periode Aktif
       │
       ▼
[Journal Entries & Lines] ◀── [ SOURCE OF TRUTH ]
       ├───▶ Dashboard KPI & Saldo Kas
       ├───▶ Buku Besar & Neraca Saldo
       └───▶ Laporan Keuangan (Laba Rugi, Neraca, Arus Kas)
```

### 2.2 Transaksi Database Atomik & Idempotensi
1. Posting transaksi, faktur, atau penyusutan aset dibungkus dalam blok `db.transaction(() => { ... })` dari `better-sqlite3`.
2. Jika pembuatan header atau baris jurnal gagal, seluruh transaksi sumber dibatalkan (*automatic rollback*).
3. Tabel `transactions` dan `settlements` dilengkapi atribut `idempotency_key` dan relasi langsung ke `journal_entry_id` untuk mencegah duplikasi jurnal saat terjadi percobaan ulang (*retry*).

### 2.3 Pencegahan Mutasi Destruktif (Immutability & Reversals)
1. Jurnal yang telah berstatus `POSTED` **dilarang keras untuk di-UPDATE atau di-DELETE**.
2. Jika ada kesalahan input, sistem menerapkan **Jurnal Pembalik (*Reversal Journal*)**:
   - Sistem membuat entitas `journal_entries` baru dengan status `REVERSED_ENTRY`.
   - Posisi debit dan kredit dari jurnal asli dibalik secara otomatis.
   - Relasi dicatat pada tabel `journal_entry_reversals` untuk tujuan jejak audit (*audit trail*).
   - Pengguna kemudian mencatat transaksi baru yang benar.

---

## 3. Klasifikasi Arus Kas (Cash Flow Engine)

### 3.1 Masalah Perhitungan Kas Konvensional
Perhitungan arus kas tidak boleh hanya mengelompokkan kategori pemasukan (*income*) dan pengeluaran (*expense*). Kasus nyata:
- **Pembelian Laptop secara Tunai:** Mengurangi kas, tetapi ini adalah aktivitas investasi aset tetap, bukan beban operasional di Laba Rugi.
- **Penerimaan Modal Pemilik / Pinjaman:** Menambah kas, tetapi merupakan aktivitas pendanaan, bukan pendapatan usaha.
- **Pengambilan Prive Pemilik:** Mengurangi kas, tetapi merupakan aktivitas pendanaan modal.
- **Beban Penyusutan:** Mengurangi laba, tetapi tidak mengeluarkan uang kas (non-cash expense).

### 3.2 Solusi Klasifikasi Aktivitas Arus Kas
Setiap akun pada *Chart of Accounts* (COA) memiliki metadata `cash_flow_activity` bertipe:
- `OPERATING` (Arus Kas Operasi: Penjualan, Beban Operasional, Piutang/Utang Usaha)
- `INVESTING` (Arus Kas Investasi: Pembelian/Penjualan Aset Tetap)
- `FINANCING` (Arus Kas Pendanaan: Setoran Modal, Penarikan Prive, Pembayaran Pokok Pinjaman)
- `NONE` (Akun kas/bank itu sendiri atau transfer internal yang netral)

Dalam laporan arus kas metode langsung (*Direct Method*), mutasi pada akun kas dianalisis berdasarkan akun lawan (*offsetting account*) dalam baris jurnal yang sama.

---

## 4. Desain Proses & Batas Keamanan Electron

### 4.1 Isolasi Proses
- **Renderer Process:**
  - `nodeIntegration: false` (dilarang memuat pustaka Node.js secara langsung).
  - `contextIsolation: true` (memisahkan memori JavaScript renderer dari preload).
  - Berkomunikasi ke Main Process hanya melalui API `window.electronAPI`.
- **Preload Script:**
  - Hanya mengekspos saluran IPC bertipe kuat (*whitelisted channels*).
- **Main Process:**
  - Mengelola siklus hidup jendela aplikasi (`BrowserWindow`).
  - Menginisialisasi koneksi SQLite tunggal (*singleton*).
  - Menjalankan seluruh logika bisnis di Application Services.

### 4.2 Skema Kontrak IPC (Type-Safe RPC)
Semua panggilan IPC menggunakan pola request-response asinkron:

```typescript
// IPC Contract Definition
export interface IpcResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

// Saluran IPC Terdaftar
export type IpcChannel = 
  | 'business:getProfile'
  | 'business:updateProfile'
  | 'coa:getAccounts'
  | 'coa:createAccount'
  | 'transaction:create'
  | 'transaction:reverse'
  | 'journal:postManual'
  | 'report:getProfitAndLoss'
  | 'report:getBalanceSheet'
  | 'report:getCashFlow'
  | 'backup:create'
  | 'backup:restore';
```

---

## 5. Diagram Alur Transaksi Lengkap (Sequence Diagram)

Berikut alur eksekusi saat pengguna mencatat transaksi pengeluaran operasional:

```mermaid
sequenceDiagram
    autonumber
    actor User as Pengguna (UI)
    participant Renderer as React Renderer
    participant Preload as IPC Bridge (Preload)
    participant Main as Electron Main Router
    participant Service as Transaction Service
    participant Engine as Accounting Engine
    participant DB as SQLite (better-sqlite3)

    User->>Renderer: Input Pengeluaran (Beban Listrik Rp 500.000 via Kas Toko)
    Renderer->>Preload: window.api.transaction.create(payload)
    Preload->>Main: ipcRenderer.invoke('transaction:create', payload)
    Main->>Service: handleCreateTransaction(payload)
    
    Service->>Engine: buildBalancedJournalLines(payload)
    Note over Engine: Debit: Beban Listrik (Rp 500.000)<br/>Kredit: Kas Toko (Rp 500.000)
    Engine-->>Service: Validated Journal Pair (Balance Verified)

    Service->>DB: db.transaction() [BEGIN IMMEDIATE]
    DB-->>Service: Transaction Lock Acquired
    Service->>DB: INSERT INTO transactions (...)
    Service->>DB: INSERT INTO journal_entries (...)
    Service->>DB: INSERT INTO journal_lines (Line 1: Debit)
    Service->>DB: INSERT INTO journal_lines (Line 2: Kredit)
    Service->>DB: INSERT INTO audit_logs (...)
    Service->>DB: COMMIT
    DB-->>Service: Transaction Committed

    Service-->>Main: Success(transactionData)
    Main-->>Preload: IpcResponse(data)
    Preload-->>Renderer: Resolves Promise
    Renderer->>User: Menampilkan Notifikasi Berhasil & Memperbarui Saldo
```

---

## 6. Periode Pembukuan & Tutup Buku (Period Closing Architecture)

Untuk menjaga keandalan laporan historis, sistem mengimplementasikan manajemen periode pembukuan:

1. **Tabel `accounting_periods`:**
   - Menyimpan periode bulanan (contoh: `2026-01`, `2026-02`).
   - Status: `OPEN` atau `LOCKED`.
   - Sebelum jurnal diposting, `Accounting Engine` memeriksa apakah `journal_date` berada pada periode yang `LOCKED`. Jika terkunci, posting ditolak dengan galat `PERIOD_LOCKED`.
2. **Tutup Buku Tahunan (`fiscal_year_closings`):**
   - Mengakumulasi seluruh saldo akun Pendapatan (4000-4999) dan Beban (5000-8999).
   - Menghasilkan Jurnal Penutup (*Closing Journal Entry*):
     - Menolkan saldo Pendapatan (Debit Pendapatan).
     - Menolkan saldo Beban (Kredit Beban).
     - Selisih laba/rugi bersih dipindahkan ke akun **Laba Ditahan / Retained Earnings (3300)**.
   - Mengunci seluruh periode pada tahun fiskal tersebut secara permanen.

---

## 7. Pola Struktur Direktori Proyek

```text
d:\DEV\DashboardKeuangan\
│
├── package.json
├── tsconfig.json
├── vite.config.ts
├── electron.vite.config.ts
├── tailwind.config.js
│
├── src/
│   ├── main/                           # Electron Main Process
│   │   ├── index.ts                    # Entry point aplikasi
│   │   ├── ipc/                        # Handler IPC terdaftar
│   │   │   ├── transaction.ipc.ts
│   │   │   ├── accounting.ipc.ts
│   │   │   ├── report.ipc.ts
│   │   │   └── backup.ipc.ts
│   │   │
│   │   ├── services/                   # Application Services & Business Logic
│   │   │   ├── accounting-engine.service.ts
│   │   │   ├── transaction.service.ts
│   │   │   ├── reporting.service.ts
│   │   │   ├── period.service.ts
│   │   │   └── backup.service.ts
│   │   │
│   │   ├── database/                   # Layer Akses Data
│   │   │   ├── connection.ts           # Koneksi better-sqlite3 singleton
│   │   │   ├── migrator.ts             # Migration runner
│   │   │   ├── migrations/             # Berkas DDL SQL migrasi
│   │   │   │   ├── 001_initial_schema.sql
│   │   │   │   └── 002_seed_default_coa.sql
│   │   │   └── repositories/           # Repositori kueri terfokus
│   │   │       ├── account.repo.ts
│   │   │       ├── journal.repo.ts
│   │   │       └── report.repo.ts
│   │   │
│   │   └── utils/                      # Helper, ID generator (UUID/ULID), logger
│   │
│   ├── preload/                        # Preload Script (Secure Bridge)
│   │   ├── index.ts
│   │   └── api-contracts.ts
│   │
│   └── renderer/                       # React Frontend
│       ├── index.html
│       ├── src/
│       │   ├── main.tsx
│       │   ├── App.tsx
│       │   ├── components/             # Reusable UI & shadcn/ui components
│       │   │   ├── ui/
│       │   │   ├── layout/             # Sidebar, Header, PageContainer
│       │   │   └── shared/             # CurrencyInput, DatePicker, ConfirmationDialog
│       │   ├── pages/                  # Halaman Aplikasi
│       │   │   ├── DashboardPage.tsx
│       │   │   ├── TransactionsPage.tsx
│       │   │   ├── AccountingPage.tsx
│       │   │   ├── CashBankPage.tsx
│       │   │   ├── ReceivablesPage.tsx
│       │   │   ├── PayablesPage.tsx
│       │   │   ├── ReportsPage.tsx
│       │   │   └── SettingsPage.tsx
│       │   ├── hooks/                  # React Hooks & Custom Query Hooks
│       │   ├── stores/                 # State management (Zustand)
│       │   └── lib/                    # Formatters (IDR, Tanggal), Validator Zod
```
