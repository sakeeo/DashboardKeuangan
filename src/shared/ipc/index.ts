import { authApi } from './auth';
import { backupApi } from './backup';
import { billingApi } from './billing';
import { brandsApi } from './brands';
import { cashApi } from './cash';
import { coreApi } from './core';
import { dashboardApi } from './dashboard';
import { equityAssetsApi } from './equity-assets';
import { licenseApi } from './license';
import { reportsApi } from './reports';

export const api = { ...coreApi, ...cashApi, ...billingApi, ...equityAssetsApi, ...reportsApi, ...dashboardApi, ...backupApi, ...authApi, ...brandsApi, ...licenseApi };
export type Api = typeof api;
export type ApiChannel = keyof Api;
export type { InOf, OutOf, ParsedOf } from './define';
