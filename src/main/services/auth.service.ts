import type Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import { AppError } from '@shared/errors';
import type { Ctx } from '@shared/types';
import { writeAudit } from '@main/utils/audit';

const MAX_FAILS = 5;
const LOCK_MS = 30_000;

/** Kunci aplikasi: PIN/kata sandi di-hash bcrypt (faktor kerja 12, SECURITY.md §4). Tidak pernah disimpan atau dicatat dalam teks asli. */
export class AuthService {
  private readonly cost: number;
  private state = { fails: 0, lockedUntil: 0 };

  constructor(private readonly db: Database.Database, opts: { cost?: number } = {}) {
    this.cost = opts.cost ?? 12;
  }

  private hashOf(ctx: Ctx): string | null {
    return (this.db.prepare('SELECT password_hash FROM users WHERE id = ?').pluck().get(ctx.userId) as string | null | undefined) ?? null;
  }

  isEnabled(ctx: Ctx): boolean { return this.hashOf(ctx) !== null; }

  setPin(ctx: Ctx, newPin: string, currentPin?: string): void {
    if (newPin.length < 4 || newPin.length > 32) throw new AppError('VALIDATION_ERROR', 'PIN atau kata sandi harus 4–32 karakter');
    const current = this.hashOf(ctx);
    if (current && (!currentPin || !bcrypt.compareSync(currentPin, current))) throw new AppError('AUTH_FAILED', 'PIN saat ini salah');
    this.db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(newPin, this.cost), ctx.userId);
    writeAudit(this.db, ctx, 'UPDATE', 'AUTH', ctx.userId ?? '', undefined, { enabled: true });
  }

  /** Lolos bila benar; AUTH_FAILED bila salah; AUTH_LOCKED 30 detik setelah 5 kegagalan beruntun. */
  verify(ctx: Ctx, pin: string, nowMs: number): void {
    const hash = this.hashOf(ctx);
    if (!hash) return;
    if (nowMs < this.state.lockedUntil) throw new AppError('AUTH_LOCKED', 'Terlalu banyak percobaan. Coba lagi sebentar lagi.');
    if (bcrypt.compareSync(pin, hash)) { this.state = { fails: 0, lockedUntil: 0 }; return; }
    this.state.fails++;
    if (this.state.fails >= MAX_FAILS) this.state = { fails: 0, lockedUntil: nowMs + LOCK_MS };
    throw new AppError('AUTH_FAILED', 'PIN salah');
  }

  disable(ctx: Ctx, currentPin: string, nowMs: number): void {
    this.verify(ctx, currentPin, nowMs);
    this.db.prepare('UPDATE users SET password_hash = NULL WHERE id = ?').run(ctx.userId);
    writeAudit(this.db, ctx, 'UPDATE', 'AUTH', ctx.userId ?? '', undefined, { enabled: false });
  }
}
