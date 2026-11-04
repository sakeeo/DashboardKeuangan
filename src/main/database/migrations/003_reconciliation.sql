CREATE TABLE IF NOT EXISTS reconciliation_marks (
  journal_line_id TEXT PRIMARY KEY,
  financial_account_id TEXT NOT NULL,
  cleared_at TEXT NOT NULL DEFAULT (datetime('now')),
  cleared_by TEXT,
  FOREIGN KEY (journal_line_id) REFERENCES journal_lines(id) ON DELETE RESTRICT,
  FOREIGN KEY (financial_account_id) REFERENCES financial_accounts(id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_recon_account ON reconciliation_marks(financial_account_id);
