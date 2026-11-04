import { z } from 'zod';
import { out } from './define';

export const authApi = {
  'auth:status': out<{ enabled: boolean; locked: boolean }>()(z.undefined()),
  'auth:verify': out<null>()(z.object({ pin: z.string().min(1) })),
  'auth:lock': out<null>()(z.undefined()),
  'auth:setPin': out<null>()(z.object({ newPin: z.string(), currentPin: z.string().optional() })),
  'auth:disable': out<null>()(z.object({ currentPin: z.string().min(1) }))
};
