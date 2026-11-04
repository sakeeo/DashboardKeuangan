import { describe, expect, it } from 'vitest';
import { AuthService } from '@main/services/auth.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

function setup() { const db = createTestDb(); const { ctx } = makeBusiness(db); return { db, ctx, svc: new AuthService(db, { cost: 4 }) }; }
const T = 1_000_000;

describe('AuthService', () => {
  it('bawaan memakai bcrypt faktor kerja 12 (SECURITY.md) dan tidak menyimpan teks asli', () => {
    const db = createTestDb(); const { ctx } = makeBusiness(db);
    const svc = new AuthService(db);
    expect(svc.isEnabled(ctx)).toBe(false);
    svc.setPin(ctx, '123456');
    expect(svc.isEnabled(ctx)).toBe(true);
    const hash = db.prepare('SELECT password_hash FROM users WHERE id = ?').pluck().get(ctx.userId) as string;
    expect(hash).toMatch(/^\$2[aby]\$12\$/);
    expect(hash).not.toContain('123456');
  }, 30_000);
  it('verify benar lolos; salah AUTH_FAILED', () => {
    const { ctx, svc } = setup(); svc.setPin(ctx, '123456');
    expect(() => svc.verify(ctx, '123456', T)).not.toThrow();
    expectCode(() => svc.verify(ctx, '000000', T), 'AUTH_FAILED');
  });
  it('lima salah beruntun mengunci 30 detik walau PIN benar; pulih setelahnya', () => {
    const { ctx, svc } = setup(); svc.setPin(ctx, '123456');
    for (let i = 0; i < 5; i++) expectCode(() => svc.verify(ctx, 'salah!', T + i), 'AUTH_FAILED');
    expectCode(() => svc.verify(ctx, '123456', T + 10_000), 'AUTH_LOCKED');
    expect(() => svc.verify(ctx, '123456', T + 31_000)).not.toThrow();
  });
  it('keberhasilan mereset hitungan gagal', () => {
    const { ctx, svc } = setup(); svc.setPin(ctx, '123456');
    for (let i = 0; i < 4; i++) expectCode(() => svc.verify(ctx, 'salah!', T), 'AUTH_FAILED');
    svc.verify(ctx, '123456', T);
    for (let i = 0; i < 4; i++) expectCode(() => svc.verify(ctx, 'salah!', T), 'AUTH_FAILED');
    expect(() => svc.verify(ctx, '123456', T)).not.toThrow();
  });
  it('mengganti PIN wajib PIN lama; PIN terlalu pendek ditolak', () => {
    const { ctx, svc } = setup(); svc.setPin(ctx, '123456');
    expectCode(() => svc.setPin(ctx, '654321'), 'AUTH_FAILED');
    expectCode(() => svc.setPin(ctx, '654321', 'salah!'), 'AUTH_FAILED');
    svc.setPin(ctx, '654321', '123456'); expect(() => svc.verify(ctx, '654321', T)).not.toThrow();
    expectCode(() => svc.setPin(ctx, '12', '654321'), 'VALIDATION_ERROR');
  });
  it('disable wajib PIN benar lalu menonaktifkan', () => {
    const { ctx, svc } = setup(); svc.setPin(ctx, '123456');
    expectCode(() => svc.disable(ctx, 'salah!', T), 'AUTH_FAILED');
    svc.disable(ctx, '123456', T); expect(svc.isEnabled(ctx)).toBe(false);
  });
});
