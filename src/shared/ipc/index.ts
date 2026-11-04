import { coreApi } from './core';

export const api = { ...coreApi };
export type Api = typeof api;
export type ApiChannel = keyof Api;
export type { InOf, OutOf } from './define';
