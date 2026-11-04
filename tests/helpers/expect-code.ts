import { expect } from 'vitest';
import type { AppError } from '@shared/errors';

export function expectCode(fn: () => unknown, code: string): void {
  try { fn(); } catch (e) { expect((e as AppError).code).toBe(code); return; }
  throw new Error(`Diharapkan melempar AppError ${code}, tetapi tidak melempar`);
}
