import { z } from 'zod';
import { out } from './define';

export const coreApi = {
  'system:getSchemaVersion': out<{ version: number; tableCount: number }>()(z.undefined())
};
