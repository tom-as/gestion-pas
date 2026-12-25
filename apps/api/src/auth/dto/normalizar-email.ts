import { Transform } from 'class-transformer';

// el mail va siempre en minuscula y sin espacios
export const NormalizarEmail = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value));
