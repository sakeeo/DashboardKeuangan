import type { api, ApiChannel, InOf, OutOf } from '@shared/ipc';
import { AppError, type ErrorCode } from '@shared/errors';
import type { IpcResponse } from '@shared/types';

declare global {
  interface Window { api: { invoke(channel: string, payload?: unknown): Promise<IpcResponse<unknown>> } }
}

export async function call<C extends ApiChannel>(channel: C, input?: InOf<(typeof api)[C]>): Promise<OutOf<(typeof api)[C]>> {
  const res = (await window.api.invoke(channel, input)) as IpcResponse<OutOf<(typeof api)[C]>>;
  if (!res.success) throw new AppError(res.error!.code as ErrorCode, res.error!.message, res.error!.details);
  return res.data as OutOf<(typeof api)[C]>;
}
