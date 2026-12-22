import { Transform } from 'class-transformer';

/**
 * Los formularios envían '' cuando un campo opcional queda sin completar.
 * @IsOptional solo ignora null/undefined, así que '' fallaría la validación.
 */
export const VacioAUndefined = () =>
  Transform(({ value }: { value: unknown }) => (value === '' ? undefined : value));
