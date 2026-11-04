-- Indeks FK yang hilang: tanpa ini join jurnal -> baris jurnal memindai seluruh tabel (ditemukan tes kinerja 10.000 jurnal).
CREATE INDEX IF NOT EXISTS idx_journal_lines_entry ON journal_lines(journal_entry_id);
