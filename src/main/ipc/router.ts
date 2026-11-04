import { ZodError } from 'zod';
import { AppError } from '@shared/errors';
import { api, type ApiChannel, type OutOf, type ParsedOf } from '@shared/ipc';
import type { IpcResponse } from '@shared/types';

export interface Registrar {
  handle(channel: string, fn: (event: unknown, payload: unknown) => Promise<unknown> | unknown): void;
}
export type Register = ReturnType<typeof createRouter>;

export function toIpcError(err: unknown): NonNullable<IpcResponse<never>['error']> {
  if (err instanceof AppError) return { code: err.code, message: err.message, details: err.details };
  if (err instanceof ZodError) return { code: 'VALIDATION_ERROR', message: 'Input tidak valid', details: err.flatten() };
  console.error(err);
  return { code: 'INTERNAL', message: 'Terjadi kesalahan tak terduga' };
}

export interface RouterGuard { isLocked(): boolean; openPrefixes: string[] }

export interface RouterEntitlement {
  check(channel: ApiChannel, payload: unknown): { code: string; message: string } | null;
}

export function createRouter(registrar: Registrar, guard?: RouterGuard, entitlement?: RouterEntitlement) {
  return function register<C extends ApiChannel>(
    channel: C,
    fn: (input: ParsedOf<(typeof api)[C]>) => OutOf<(typeof api)[C]> | Promise<OutOf<(typeof api)[C]>>
  ): void {
    registrar.handle(channel, async (_event, payload) => {
      if (guard?.isLocked() && !guard.openPrefixes.some((p) => channel.startsWith(p))) {
        return { success: false, error: { code: 'AUTH_LOCKED', message: 'Aplikasi terkunci' } } satisfies IpcResponse<unknown>;
      }
      try {
        const denied = entitlement?.check(channel, payload);
        if (denied) return { success: false, error: denied } satisfies IpcResponse<unknown>;
        const input = api[channel].input.parse(payload) as ParsedOf<(typeof api)[C]>;
        return { success: true, data: await fn(input) } satisfies IpcResponse<unknown>;
      } catch (err) {
        return { success: false, error: toIpcError(err) } satisfies IpcResponse<unknown>;
      }
    });
  };
}
