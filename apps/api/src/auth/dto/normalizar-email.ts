import { Transform } from 'class-transformer';

/** El email de acceso se guarda y se busca sin espacios y en minúscula */
export const NormalizarEmail = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value));
