import { applyDecorators } from '@nestjs/common';
import { IsNumber, IsString, Max, MaxLength, ValidateBy } from 'class-validator';
import { hoyISO } from './fechas';

/** Mayor valor que entra en las columnas de importe, numeric(14,2) */
export const IMPORTE_MAXIMO = 999_999_999_999.99;

/** Texto que no supera el largo de su columna */
export const Texto = (maximo: number) =>
  applyDecorators(
    IsString({ message: '$property tiene que ser un texto' }),
    MaxLength(maximo, { message: '$property no puede superar los $constraint1 caracteres' }),
  );

/** Número que entra en una columna de importe */
export const Importe = () =>
  applyDecorators(
    IsNumber({}, { message: '$property tiene que ser un número' }),
    Max(IMPORTE_MAXIMO, { message: '$property es demasiado grande' }),
  );

/** Rechaza las fechas posteriores a hoy en Argentina */
export const FechaNoFutura = () =>
  ValidateBy(
    {
      name: 'fechaNoFutura',
      validator: { validate: (valor) => typeof valor === 'string' && valor.slice(0, 10) <= hoyISO() },
    },
    { message: '$property no puede ser una fecha futura' },
  );
