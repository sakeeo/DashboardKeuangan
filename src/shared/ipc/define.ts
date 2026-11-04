import type { z, ZodTypeAny } from 'zod';

export interface Endpoint<I extends ZodTypeAny = ZodTypeAny, O = unknown> { input: I; _out?: O }
export const out = <O>() => <I extends ZodTypeAny>(input: I): Endpoint<I, O> => ({ input });
export type InOf<E> = E extends Endpoint<infer I, any> ? z.infer<I> : never;
export type OutOf<E> = E extends Endpoint<any, infer O> ? O : never;
