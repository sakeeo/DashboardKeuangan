import type { z, ZodTypeAny } from 'zod';

export interface Endpoint<I extends ZodTypeAny = ZodTypeAny, O = unknown> { input: I; _out?: O }
export const out = <O>() => <I extends ZodTypeAny>(input: I): Endpoint<I, O> => ({ input });
/** Tipe yang dikirim klien (sebelum default zod diterapkan). */
export type InOf<E> = E extends Endpoint<infer I, any> ? z.input<I> : never;
/** Tipe yang diterima handler (setelah parse zod, default terisi). */
export type ParsedOf<E> = E extends Endpoint<infer I, any> ? z.output<I> : never;
export type OutOf<E> = E extends Endpoint<any, infer O> ? O : never;
