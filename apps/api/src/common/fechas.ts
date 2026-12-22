const ZONA_HORARIA = 'America/Argentina/Buenos_Aires';

/**
 * Fecha de hoy en Argentina como 'YYYY-MM-DD', el formato de las columnas `date`.
 * No usa toISOString(): en UTC el día cambia a las 21:00 hora argentina.
 */
export function hoyISO(): string {
  // El locale sv-SE formatea como YYYY-MM-DD
  return new Date().toLocaleDateString('sv-SE', { timeZone: ZONA_HORARIA });
}

/** Fecha de hoy (en Argentina) más N días, como 'YYYY-MM-DD' */
export function hoyMasDiasISO(dias: number): string {
  return sumarDiasISO(hoyISO(), dias);
}

/** 'YYYY-MM-DD' más N días */
export function sumarDiasISO(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}
