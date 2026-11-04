import { billingApi } from './billing';
import { cashApi } from './cash';
import { coreApi } from './core';

export const api = { ...coreApi, ...cashApi, ...billingApi };
export type Api = typeof api;
export type ApiChannel = keyof Api;
export type { InOf, OutOf, ParsedOf } from './define';
