import type { api, ApiChannel, InOf, OutOf } from '@shared/ipc';
import { AppError, type ErrorCode } from '@shared/errors';
import type { IpcResponse } from '@shared/types';

declare global {
  interface Window { api: { invoke(channel: string, payload?: unknown): Promise<IpcResponse<unknown>> } }
}

type AccessCode = 'PLAN_REQUIRED' | 'READ_ONLY';
let onAccessError: ((code: AccessCode, message: string) => void) | null = null;
/** Dipakai store lisensi. Disuntik agar `api.ts` tidak mengimpor store dan tidak terjadi impor melingkar. */
export function setAccessErrorHandler(fn: (code: AccessCode, message: string) => void): void { onAccessError = fn; }

export async function call<C extends ApiChannel>(channel: C, input?: InOf<(typeof api)[C]>): Promise<OutOf<(typeof api)[C]>> {
  const res = (await window.api.invoke(channel, input)) as IpcResponse<OutOf<(typeof api)[C]>>;
  if (!res.success) {
    const { code, message, details } = res.error!;
    if (code === 'PLAN_REQUIRED' || code === 'READ_ONLY') onAccessError?.(code, message);
    throw new AppError(code as ErrorCode, message, details);
  }
  return res.data as OutOf<(typeof api)[C]>;
}
