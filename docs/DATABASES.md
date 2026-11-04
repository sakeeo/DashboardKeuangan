# Spesifikasi Basis Data (DATABASES.md)
## UMKM Finance Desktop

**Nama Berkas Database:** `umkm_finance.db`  
**Mesin Basis Data:** SQLite 3 (melalui driver `better-sqlite3`)  
**Satuan Nilai Finansial:** `INTEGER` (Rupiah penuh, tanpa desimal pecahan)  
**Format Waktu:** ISO 8601 Strings (`YYYY-MM-DDTHH:MM:SSZ` atau `YYYY-MM-DD`)

---

## 1. Konfigurasi Lingkungan & Pragmas SQLite

Setiap kali koneksi database dibuka oleh Electron Main Process, PRAGMA berikut wajib dieksekusi secara berurutan:

```sql
-- 1. Mengaktifkan penegakan integritas Foreign Key
PRAGMA foreign_keys = ON;

-- 2. Mengaktifkan mode Write-Ahead Logging (WAL) untuk performa konkuren tinggi
PRAGMA journal_mode = WAL;

-- 3. Mengatur level sinkronisasi disk yang seimbang antara keamanan dan kecepatan
PRAGMA synchronous = NORMAL;

-- 4. Memaksa pengkodean karakter UTF-8 standar
PRAGMA encoding = 'UTF-8';

-- 5. Mengatur batas waktu tunggu penguncian basis data (5000 ms)
PRAGMA busy_timeout = 5000;
```

---

## 2. Diagram Hubungan Entitas (Entity-Relationship Diagram / ERD)

```mermaid
erDiagram
    businesses ||--o{ users : "memiliki"
    businesses ||--o{ app_settings : "memiliki"
    businesses ||--o{ accounts : "memiliki"
    businesses ||--o{ categories : "memiliki"
    businesses ||--o{ financial_accounts : "memiliki"
    businesses ||--o{ accounting_periods : "memiliki"
    businesses ||--o{ fiscal_year_closings : "memiliki"
    businesses ||--o{ parties : "memiliki"
    businesses ||--o{ transactions : "memiliki"
    businesses ||--o{ journal_entries : "memiliki"
    businesses ||--o{ assets : "memiliki"
    businesses ||--o{ budgets : "memiliki"
    businesses ||--o{ audit_logs : "memiliki"

    accounts ||--o{ accounts : "parent_id"
    accounts ||--o{ categories : "terpetakan_ke"
    accounts ||--o{ financial_accounts : "terkait_ke"
    accounts ||--o{ journal_lines : "memiliki_baris"
    accounts ||--o{ budgets : "memiliki_anggaran"

    transactions ||--o{ transaction_lines : "memiliki"
    transactions ||--o{ attachments : "memiliki"
    transactions ||--o| journal_entries : "menghasilkan"

    journal_entries ||--|{ journal_lines : "terdiri_atas"
    journal_entries ||--o| journal_entry_reversals : "dibalikkan_oleh"

    parties ||--o{ invoices : "menerima"
    parties ||--o{ bills : "menerbitkan"

    invoices ||--|{ invoice_lines : "memiliki"
    invoices ||--o| journal_entries : "menghasilkan"
    invoices ||--o{ settlements : "dilunasi_via"

    bills ||--|{ bill_lines : "memiliki"
    bills ||--o| journal_entries : "menghasilkan"
    bills ||--o{ settlements : "dibayar_via"

    settlements ||--o| journal_entries : "menghasilkan"
    financial_accounts ||--o{ settlements : "media_bayar"

    assets ||--o{ depreciation_records : "mengalami"
    depreciation_records ||--o| journal_entries : "menghasilkan"
```

---

## 3. Skema Lengkap Tabel Basis Data (DDL)

### 3.1 Manajemen Migrasi & Konfigurasi Sistem

```sql
-- Tabel pelacak versi migrasi skema
CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    applied_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Tabel data profil bisnis (Single Business per Database)
CREATE TABLE IF NOT EXISTS businesses (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    business_type TEXT NOT NULL,            -- e.g. 'RETAIL', 'SERVICE', 'F&B'
    address TEXT,
    phone TEXT,
    currency TEXT NOT NULL DEFAULT 'IDR',
    fiscal_year_start INTEGER NOT NULL DEFAULT 1, -- Bulan awal tahun buku (1 = Januari)
    is_setup_completed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Tabel konfigurasi aplikasi & preferensi
CREATE TABLE IF NOT EXISTS app_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    business_id TEXT NOT NULL,
    setting_key TEXT NOT NULL,
    setting_value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
    UNIQUE(business_id, setting_key)
);

-- Tabel pengguna aplikasi
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT,                     -- Kosong jika mode proteksi dinonaktifkan
    role TEXT NOT NULL DEFAULT 'OWNER',     -- 'OWNER', 'STAFF'
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);
```

---

### 3.2 Master Data Akuntansi & Periode Pembukuan

```sql
-- Tabel Periode Pembukuan (Status Kunci Buku)
CREATE TABLE IF NOT EXISTS accounting_periods (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL,
    period_key TEXT NOT NULL,               -- e.g. '2026-01', '2026-02'
    start_date TEXT NOT NULL,               -- '2026-01-01'
    end_date TEXT NOT NULL,                 -- '2026-01-31'
    status TEXT NOT NULL DEFAULT 'OPEN',    -- 'OPEN', 'LOCKED'
    locked_at TEXT,
    locked_by TEXT,
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
    FOREIGN KEY (locked_by) REFERENCES users(id),
    UNIQUE(business_id, period_key)
);

-- Bagan Akun (Chart of Accounts / COA)
CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL,
    code TEXT NOT NULL,                     -- e.g. '1100', '4100'
    name TEXT NOT NULL,
    account_type TEXT NOT NULL,             -- 'ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE'
    normal_balance TEXT NOT NULL,           -- 'DEBIT', 'CREDIT'
    parent_id TEXT,
    cash_flow_activity TEXT NOT NULL DEFAULT 'NONE', -- 'OPERATING', 'INVESTING', 'FINANCING', 'NONE'
    is_system INTEGER NOT NULL DEFAULT 0,   -- 1 = Akun sistem bawaan (tidak boleh dihapus)
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
    FOREIGN KEY (parent_id) REFERENCES accounts(id) ON DELETE RESTRICT,
    UNIQUE(business_id, code)
);

-- Kategori Operasional Transaksi
CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL,                     -- 'INCOME', 'EXPENSE'
    account_id TEXT NOT NULL,               -- Relasi ke COA (Revenue atau Expense)
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
    FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE RESTRICT
);

-- Akun Finansial (Kas, Bank, E-Wallet)
CREATE TABLE IF NOT EXISTS financial_accounts (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL,
    name TEXT NOT NULL,                     -- e.g. 'Kas Toko', 'BCA Rekening Utama'
    account_id TEXT NOT NULL,               -- Relasi ke COA bertipe ASSET
    account_kind TEXT NOT NULL,             -- 'CASH', 'BANK', 'EWALLET'
    account_number TEXT,
    bank_name TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
    FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE RESTRICT
);
```

---

### 3.3 Transaksi Sumber & Jurnal Berpasangan (Core Accounting)

```sql
-- Tabel Header Transaksi Sumber (Source Document)
CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL,
    transaction_number TEXT NOT NULL,       -- e.g. 'TRX-202601-0001'
    transaction_type TEXT NOT NULL,         -- 'INCOME', 'EXPENSE', 'TRANSFER', 'OPENING_BALANCE'
    transaction_date TEXT NOT NULL,         -- 'YYYY-MM-DD'
    description TEXT,
    total_amount INTEGER NOT NULL,          -- Nominal Rupiah (>= 0)
    status TEXT NOT NULL DEFAULT 'POSTED',  -- 'DRAFT', 'POSTED', 'REVERSED'
    reference_number TEXT,
    idempotency_key TEXT,                   -- Mencegah submit ganda
    journal_entry_id TEXT,                  -- Tautan 1-ke-1 ke jurnal yang dihasilkan
    created_by TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (journal_entry_id) REFERENCES journal_entries(id) ON DELETE SET NULL,
    UNIQUE(business_id, transaction_number),
    UNIQUE(business_id, idempotency_key),
    CHECK (total_amount >= 0)
);

-- Tabel Detail Baris Transaksi
CREATE TABLE IF NOT EXISTS transaction_lines (
    id TEXT PRIMARY KEY,
    transaction_id TEXT NOT NULL,
    account_id TEXT NOT NULL,
    amount INTEGER NOT NULL,
    description TEXT,
    FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE,
    FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE RESTRICT,
    CHECK (amount >= 0)
);

-- Tabel Berkas Lampiran Transaksi
CREATE TABLE IF NOT EXISTS attachments (
    id TEXT PRIMARY KEY,
    transaction_id TEXT NOT NULL,
    file_name TEXT NOT NULL,
    file_path TEXT NOT NULL,                -- Lokasi penyimpanan di UserData/attachments
    mime_type TEXT,
    file_size INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE
);

-- =========================================================================
-- SUMBER KEBENARAN UTAMA (SINGLE SOURCE OF TRUTH) UNTUK SEMUA LAPORAN
-- =========================================================================

-- Header Jurnal Umum
CREATE TABLE IF NOT EXISTS journal_entries (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL,
    transaction_id TEXT,                    -- Relasi balik ke transaksi sumber
    journal_number TEXT NOT NULL,           -- e.g. 'JRN-202601-0001'
    journal_date TEXT NOT NULL,             -- 'YYYY-MM-DD'
    description TEXT NOT NULL,
    source_module TEXT NOT NULL,            -- 'TRANSACTION', 'INVOICE', 'BILL', 'SETTLEMENT', 'DEPRECIATION', 'CLOSING', 'MANUAL'
    status TEXT NOT NULL DEFAULT 'POSTED',  -- 'POSTED', 'REVERSED'
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    posted_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
    FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE SET NULL,
    UNIQUE(business_id, journal_number)
);

-- Detail Baris Jurnal (Double-Entry Lines)
CREATE TABLE IF NOT EXISTS journal_lines (
    id TEXT PRIMARY KEY,
    journal_entry_id TEXT NOT NULL,
    account_id TEXT NOT NULL,
    debit INTEGER NOT NULL DEFAULT 0,
    credit INTEGER NOT NULL DEFAULT 0,
    description TEXT,
    FOREIGN KEY (journal_entry_id) REFERENCES journal_entries(id) ON DELETE CASCADE,
    FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE RESTRICT,
    CHECK (debit >= 0 AND credit >= 0),
    CHECK (NOT (debit > 0 AND credit > 0)),
    CHECK (debit > 0 OR credit > 0)
);

-- Tabel Pelacak Jurnal Pembalik (Reversals Relational Table)
CREATE TABLE IF NOT EXISTS journal_entry_reversals (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL,
    original_journal_id TEXT NOT NULL,
    reversal_journal_id TEXT NOT NULL,
    reversal_reason TEXT NOT NULL,
    reversed_at TEXT NOT NULL DEFAULT (datetime('now')),
    reversed_by TEXT,
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
    FOREIGN KEY (original_journal_id) REFERENCES journal_entries(id) ON DELETE RESTRICT,
    FOREIGN KEY (reversal_journal_id) REFERENCES journal_entries(id) ON DELETE RESTRICT,
    FOREIGN KEY (reversed_by) REFERENCES users(id),
    UNIQUE(original_journal_id),
    UNIQUE(reversal_journal_id)
);
```

---

### 3.4 Piutang, Utang & Pelunasan (Receivables & Payables)

```sql
-- Master Data Pihak Ketiga (Pelanggan / Pemasok)
CREATE TABLE IF NOT EXISTS parties (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL,
    name TEXT NOT NULL,
    party_type TEXT NOT NULL,               -- 'CUSTOMER', 'VENDOR', 'BOTH'
    phone TEXT,
    email TEXT,
    address TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

-- Faktur Penjualan (Accounts Receivable Invoice)
CREATE TABLE IF NOT EXISTS invoices (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL,
    party_id TEXT NOT NULL,
    invoice_number TEXT NOT NULL,           -- e.g. 'INV-202601-0001'
    invoice_date TEXT NOT NULL,             -- 'YYYY-MM-DD'
    due_date TEXT NOT NULL,                 -- 'YYYY-MM-DD'
    total_amount INTEGER NOT NULL,
    paid_amount INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'UNPAID',  -- 'UNPAID', 'PARTIALLY_PAID', 'PAID', 'OVERDUE'
    journal_entry_id TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
    FOREIGN KEY (party_id) REFERENCES parties(id) ON DELETE RESTRICT,
    FOREIGN KEY (journal_entry_id) REFERENCES journal_entries(id) ON DELETE SET NULL,
    UNIQUE(business_id, invoice_number),
    CHECK (total_amount >= 0),
    CHECK (paid_amount <= total_amount)
);

-- Rincian Baris Faktur Penjualan
CREATE TABLE IF NOT EXISTS invoice_lines (
    id TEXT PRIMARY KEY,
    invoice_id TEXT NOT NULL,
    revenue_account_id TEXT NOT NULL,       -- Akun COA Pendapatan (e.g. 4100 / 4200)
    item_name TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price INTEGER NOT NULL,
    subtotal INTEGER NOT NULL,
    FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
    FOREIGN KEY (revenue_account_id) REFERENCES accounts(id) ON DELETE RESTRICT,
    CHECK (quantity > 0),
    CHECK (unit_price >= 0),
    CHECK (subtotal = quantity * unit_price)
);

-- Tagihan Pembelian (Accounts Payable Bill)
CREATE TABLE IF NOT EXISTS bills (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL,
    party_id TEXT NOT NULL,
    bill_number TEXT NOT NULL,              -- e.g. 'BIL-202601-0001'
    bill_date TEXT NOT NULL,
    due_date TEXT NOT NULL,
    total_amount INTEGER NOT NULL,
    paid_amount INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'UNPAID',  -- 'UNPAID', 'PARTIALLY_PAID', 'PAID', 'OVERDUE'
    journal_entry_id TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
    FOREIGN KEY (party_id) REFERENCES parties(id) ON DELETE RESTRICT,
    FOREIGN KEY (journal_entry_id) REFERENCES journal_entries(id) ON DELETE SET NULL,
    UNIQUE(business_id, bill_number),
    CHECK (total_amount >= 0),
    CHECK (paid_amount <= total_amount)
);

-- Rincian Baris Tagihan Pembelian
CREATE TABLE IF NOT EXISTS bill_lines (
    id TEXT PRIMARY KEY,
    bill_id TEXT NOT NULL,
    expense_or_asset_account_id TEXT NOT NULL, -- Akun COA Beban atau Aset Terkait
    item_name TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price INTEGER NOT NULL,
    subtotal INTEGER NOT NULL,
    FOREIGN KEY (bill_id) REFERENCES bills(id) ON DELETE CASCADE,
    FOREIGN KEY (expense_or_asset_account_id) REFERENCES accounts(id) ON DELETE RESTRICT,
    CHECK (quantity > 0),
    CHECK (unit_price >= 0),
    CHECK (subtotal = quantity * unit_price)
);

-- Tabel Pelunasan Pembayaran (Settlements / Partial Payments)
CREATE TABLE IF NOT EXISTS settlements (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL,
    document_type TEXT NOT NULL,            -- 'INVOICE', 'BILL'
    document_id TEXT NOT NULL,              -- ID faktur atau tagihan yang dilunasi
    payment_date TEXT NOT NULL,             -- 'YYYY-MM-DD'
    financial_account_id TEXT NOT NULL,     -- Kas/Bank yang digunakan
    amount INTEGER NOT NULL,                -- Nominal cicilan / pelunasan
    reference_number TEXT,
    journal_entry_id TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
    FOREIGN KEY (financial_account_id) REFERENCES financial_accounts(id) ON DELETE RESTRICT,
    FOREIGN KEY (journal_entry_id) REFERENCES journal_entries(id) ON DELETE SET NULL,
    CHECK (amount > 0)
);
```

---

### 3.5 Aset Tetap, Anggaran & Tutup Buku

```sql
-- Pendaftaran Aset Tetap
CREATE TABLE IF NOT EXISTS assets (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL,
    asset_name TEXT NOT NULL,
    asset_account_id TEXT NOT NULL,         -- Akun COA Aset (e.g. 1500 Peralatan)
    depreciation_account_id TEXT NOT NULL,  -- Akun COA Akumulasi Depresiasi (e.g. 1510)
    expense_account_id TEXT NOT NULL,       -- Akun COA Beban Depresiasi (e.g. 6500)
    acquisition_date TEXT NOT NULL,
    acquisition_cost INTEGER NOT NULL,
    residual_value INTEGER NOT NULL DEFAULT 0,
    useful_life_months INTEGER NOT NULL,
    depreciation_method TEXT NOT NULL DEFAULT 'STRAIGHT_LINE',
    status TEXT NOT NULL DEFAULT 'ACTIVE',  -- 'ACTIVE', 'FULLY_DEPRECIATED', 'DISPOSED'
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
    FOREIGN KEY (asset_account_id) REFERENCES accounts(id) ON DELETE RESTRICT,
    FOREIGN KEY (depreciation_account_id) REFERENCES accounts(id) ON DELETE RESTRICT,
    FOREIGN KEY (expense_account_id) REFERENCES accounts(id) ON DELETE RESTRICT,
    CHECK (acquisition_cost > 0),
    CHECK (residual_value >= 0),
    CHECK (useful_life_months > 0)
);

-- Catatan Eksekusi Depresiasi Periodik
CREATE TABLE IF NOT EXISTS depreciation_records (
    id TEXT PRIMARY KEY,
    asset_id TEXT NOT NULL,
    period_key TEXT NOT NULL,               -- e.g. '2026-01'
    amount INTEGER NOT NULL,
    journal_entry_id TEXT,
    calculated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE,
    FOREIGN KEY (journal_entry_id) REFERENCES journal_entries(id) ON DELETE SET NULL,
    UNIQUE(asset_id, period_key)
);

-- Anggaran Biaya (Budget Planning)
CREATE TABLE IF NOT EXISTS budgets (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL,
    account_id TEXT NOT NULL,               -- Akun Beban (Expense)
    period_key TEXT NOT NULL,               -- e.g. '2026-01' atau '2026'
    amount INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
    FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE RESTRICT,
    UNIQUE(business_id, account_id, period_key),
    CHECK (amount >= 0)
);

-- Catatan Tutup Buku Tahunan (Fiscal Year Closing)
CREATE TABLE IF NOT EXISTS fiscal_year_closings (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL,
    fiscal_year INTEGER NOT NULL,           -- e.g. 2026
    closed_at TEXT NOT NULL DEFAULT (datetime('now')),
    closed_by TEXT,
    retained_earnings_amount INTEGER NOT NULL, -- Nominal laba/rugi yang dipindahkan
    closing_journal_entry_id TEXT NOT NULL,
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
    FOREIGN KEY (closed_by) REFERENCES users(id),
    FOREIGN KEY (closing_journal_entry_id) REFERENCES journal_entries(id) ON DELETE RESTRICT,
    UNIQUE(business_id, fiscal_year)
);
```

---

### 3.6 Jejak Audit & Riwayat Backup

```sql
-- Log Audit Perubahan Data
CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL,
    user_id TEXT,
    action TEXT NOT NULL,                   -- 'CREATE', 'UPDATE', 'REVERSE', 'LOCK_PERIOD', 'BACKUP'
    entity_type TEXT NOT NULL,              -- 'TRANSACTION', 'JOURNAL', 'ACCOUNT', 'INVOICE'
    entity_id TEXT NOT NULL,
    old_value TEXT,                         -- JSON string data sebelum perubahan
    new_value TEXT,                         -- JSON string data sesudah perubahan
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);

-- Riwayat Pencadangan Basis Data
CREATE TABLE IF NOT EXISTS backup_history (
    id TEXT PRIMARY KEY,
    file_path TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    backup_type TEXT NOT NULL,              -- 'MANUAL', 'AUTOMATIC'
    status TEXT NOT NULL,                   -- 'SUCCESS', 'FAILED'
    checksum TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
```

---

## 4. Indeks Kinerja Kueri (Indexing Strategy)

Untuk memastikan kecepatan respons agregasi laporan finansial di bawah 50 ms meskipun volume jurnal mencapai puluhan ribu baris:

```sql
-- Indeks baris jurnal (Kunci kecepatan Buku Besar & Laporan Keuangan)
CREATE INDEX IF NOT EXISTS idx_journal_lines_account_entry ON journal_lines(account_id, journal_entry_id);
CREATE INDEX IF NOT EXISTS idx_journal_entries_date_status ON journal_entries(journal_date, status);
CREATE INDEX IF NOT EXISTS idx_journal_entries_business_date ON journal_entries(business_id, journal_date);

-- Indeks dokumen transaksi & pelunasan
CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(transaction_date);
CREATE INDEX IF NOT EXISTS idx_transactions_business_type ON transactions(business_id, transaction_type);
CREATE INDEX IF NOT EXISTS idx_invoices_due_status ON invoices(due_date, status);
CREATE INDEX IF NOT EXISTS idx_bills_due_status ON bills(due_date, status);
CREATE INDEX IF NOT EXISTS idx_settlements_doc ON settlements(document_type, document_id);

-- Indeks periode akuntansi
CREATE INDEX IF NOT EXISTS idx_accounting_periods_lookup ON accounting_periods(business_id, period_key);
```

---

## 5. Data Awal Bawaan (Seed Data: Standar COA SAK EMKM)

Daftar Bagan Akun standar Indonesia yang otomatis ditanam saat pertama kali bisnis didaftarkan:

| Kode Akun | Nama Akun | Tipe Akun | Saldo Normal | Klasifikasi Arus Kas | Sistem? |
|---|---|---|---|---|---|
| **1101** | Kas Tunai (Petty Cash) | `ASSET` | `DEBIT` | `NONE` | Ya |
| **1102** | Kas Operasional / Toko | `ASSET` | `DEBIT` | `NONE` | Ya |
| **1201** | Rekening Bank Utama | `ASSET` | `DEBIT` | `NONE` | Ya |
| **1202** | Rekening Bank Cadangan | `ASSET` | `DEBIT` | `NONE` | Tidak |
| **1203** | Dompet Digital (E-Wallet) | `ASSET` | `DEBIT` | `NONE` | Tidak |
| **1301** | Piutang Usaha (Trade Receivables) | `ASSET` | `DEBIT` | `OPERATING` | Ya |
| **1401** | Persediaan Barang Dagang | `ASSET` | `DEBIT` | `OPERATING` | Ya |
| **1501** | Peralatan & Mesin Usaha | `ASSET` | `DEBIT` | `INVESTING` | Ya |
| **1502** | Akumulasi Penyusutan Peralatan | `ASSET` | `CREDIT` | `NONE` | Ya |
| **1503** | Kendaraan Operasional | `ASSET` | `DEBIT` | `INVESTING` | Tidak |
| **1504** | Akumulasi Penyusutan Kendaraan | `ASSET` | `CREDIT` | `NONE` | Tidak |
| **2101** | Utang Usaha (Trade Payables) | `LIABILITY` | `CREDIT` | `OPERATING` | Ya |
| **2201** | Utang Bank / Pinjaman Usaha | `LIABILITY` | `CREDIT` | `FINANCING` | Ya |
| **2301** | Utang Gaji & Beban Akrual | `LIABILITY` | `CREDIT` | `OPERATING` | Ya |
| **3101** | Modal Pemilik (Owner Capital) | `EQUITY` | `CREDIT` | `FINANCING` | Ya |
| **3201** | Penarikan Pribadi (Owner Drawings/Prive) | `EQUITY` | `DEBIT` | `FINANCING` | Ya |
| **3301** | Laba Ditahan (Retained Earnings) | `EQUITY` | `CREDIT` | `NONE` | Ya |
| **4101** | Pendapatan Penjualan Barang | `REVENUE` | `CREDIT` | `OPERATING` | Ya |
| **4201** | Pendapatan Jasa / Layanan | `REVENUE` | `CREDIT` | `OPERATING` | Ya |
| **5101** | Beban Pokok Penjualan (HPP) | `EXPENSE` | `DEBIT` | `OPERATING` | Ya |
| **6101** | Beban Gaji & Upah Karyawan | `EXPENSE` | `DEBIT` | `OPERATING` | Ya |
| **6201** | Beban Sewa Tempat Usaha | `EXPENSE` | `DEBIT` | `OPERATING` | Ya |
| **6301** | Beban Listrik, Air & Internet | `EXPENSE` | `DEBIT` | `OPERATING` | Ya |
| **6401** | Beban Pemasaran & Promosi | `EXPENSE` | `DEBIT` | `OPERATING` | Ya |
| **6501** | Beban Penyusutan Aset Tetap | `EXPENSE` | `DEBIT` | `NONE` | Ya |
| **6901** | Beban Operasional Lainnya | `EXPENSE` | `DEBIT` | `OPERATING` | Ya |
| **7101** | Pendapatan Bunga Bank | `REVENUE` | `CREDIT` | `OPERATING` | Ya |
| **8101** | Biaya Administrasi Bank | `EXPENSE` | `DEBIT` | `OPERATING` | Ya |
