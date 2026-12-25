const ZONA_HORARIA = 'America/Argentina/Buenos_Aires';

// hoy en Argentina. No usar toISOString() porque a las 21 ya devuelve mañana
export function hoyISO(): string {
  return new Date().toLocaleDateString('sv-SE', { timeZone: ZONA_HORARIA });
}

export function hoyMasDiasISO(dias: number): string {
  return sumarDiasISO(hoyISO(), dias);
}

export function sumarDiasISO(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}
