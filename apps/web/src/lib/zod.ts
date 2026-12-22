import { z } from 'zod';

/** Un input numérico vacío entrega '': sin esto z.coerce lo convertiría en 0 */
const vacioAUndefined = (v: unknown) =>
  v === '' || v === null || v === undefined ? undefined : Number(v);

export const numeroRequerido = (min = 0) =>
  z.preprocess(
    vacioAUndefined,
    z.number({ required_error: 'Requerido', invalid_type_error: 'Número inválido' }).min(min, `Mínimo ${min}`),
  );

export const numeroOpcional = (schema: z.ZodNumber = z.number().min(0)) =>
  z.preprocess(vacioAUndefined, schema.optional());
