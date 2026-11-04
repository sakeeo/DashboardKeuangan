import { billingApi } from './billing';
import { cashApi } from './cash';
import { coreApi } from './core';
import { equityAssetsApi } from './equity-assets';

export const api = { ...coreApi, ...cashApi, ...billingApi, ...equityAssetsApi };
export type Api = typeof api;
export type ApiChannel = keyof Api;
export type { InOf, OutOf, ParsedOf } from './define';
