CREATE TRIGGER IF NOT EXISTS trg_journal_lines_no_update BEFORE UPDATE ON journal_lines
BEGIN SELECT RAISE(ABORT, 'IMMUTABLE_JOURNAL'); END;

CREATE TRIGGER IF NOT EXISTS trg_journal_lines_no_delete BEFORE DELETE ON journal_lines
BEGIN SELECT RAISE(ABORT, 'IMMUTABLE_JOURNAL'); END;

CREATE TRIGGER IF NOT EXISTS trg_journal_entries_no_delete BEFORE DELETE ON journal_entries
BEGIN SELECT RAISE(ABORT, 'IMMUTABLE_JOURNAL'); END;

-- Satu-satunya UPDATE yang diizinkan: POSTED -> REVERSED tanpa mengubah kolom lain.
CREATE TRIGGER IF NOT EXISTS trg_journal_entries_guard_update BEFORE UPDATE ON journal_entries
WHEN NOT (
  OLD.status = 'POSTED' AND NEW.status = 'REVERSED'
  AND NEW.id = OLD.id AND NEW.business_id = OLD.business_id
  AND NEW.journal_number = OLD.journal_number AND NEW.journal_date = OLD.journal_date
  AND NEW.description = OLD.description AND NEW.source_module = OLD.source_module
  AND NEW.transaction_id IS OLD.transaction_id
)
BEGIN SELECT RAISE(ABORT, 'IMMUTABLE_JOURNAL'); END;
