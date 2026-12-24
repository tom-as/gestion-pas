import { z } from 'zod';
import { hoyISO } from './fechas';

/** Mayor importe que guarda la base, numeric(14,2) */
const IMPORTE_MAXIMO = 999_999_999_999.99;
const muyGrande = (max: number) => (max === IMPORTE_MAXIMO ? 'Importe demasiado grande' : `Máximo ${max}`);

/** Un input numérico vacío entrega '': sin esto z.coerce lo convertiría en 0 */
const vacioAUndefined = (v: unknown) =>
  v === '' || v === null || v === undefined ? undefined : Number(v);

export const numeroRequerido = (min = 0, max = IMPORTE_MAXIMO) =>
  z.preprocess(
    vacioAUndefined,
    z.number({ required_error: 'Requerido', invalid_type_error: 'Número inválido' }).min(min, `Mínimo ${min}`).max(max, muyGrande(max)),
  );

export const numeroOpcional = (schema: z.ZodNumber = z.number().min(0).max(IMPORTE_MAXIMO, muyGrande(IMPORTE_MAXIMO))) =>
  z.preprocess(vacioAUndefined, schema.optional());

export const fechaNoFutura = (schema: z.ZodString = z.string()) =>
  schema.refine((f) => f <= hoyISO(), 'No puede ser una fecha futura');
