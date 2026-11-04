import { z } from 'zod';
import type { DashboardSummary } from '../../main/services/dashboard.service';
import { out } from './define';

export const dashboardApi = {
  'dashboard:getSummary': out<DashboardSummary>()(z.object({ preset: z.enum(['hari', 'minggu', 'bulan', 'tahun']) }))
};
