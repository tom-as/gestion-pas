import { Transform } from 'class-transformer';

// los formularios mandan '' en los campos opcionales y fallaba la validacion
export const VacioAUndefined = () =>
  Transform(({ value }: { value: unknown }) => (value === '' ? undefined : value));
