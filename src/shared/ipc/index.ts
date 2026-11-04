import { authApi } from './auth';
import { backupApi } from './backup';
import { billingApi } from './billing';
import { cashApi } from './cash';
import { coreApi } from './core';
import { dashboardApi } from './dashboard';
import { equityAssetsApi } from './equity-assets';
import { reportsApi } from './reports';

export const api = { ...coreApi, ...cashApi, ...billingApi, ...equityAssetsApi, ...reportsApi, ...dashboardApi, ...backupApi, ...authApi };
export type Api = typeof api;
export type ApiChannel = keyof Api;
export type { InOf, OutOf, ParsedOf } from './define';
