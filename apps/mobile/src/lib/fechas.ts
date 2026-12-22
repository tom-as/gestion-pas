/** Días desde hoy hasta la fecha (negativo si ya pasó), sin corrimiento por zona horaria */
export function diasHasta(fecha: string): number {
  const [a, m, d] = fecha.slice(0, 10).split('-').map(Number);
  const hoy = new Date();
  return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())) / 86_400_000);
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** '2026-12-27' → { dia: 27, mes: 'dic', anio: 2026 } */
export function partesFecha(fecha: string): { dia: number; mes: string; anio: number } {
  const [a, m, d] = fecha.slice(0, 10).split('-').map(Number);
  return { dia: d, mes: MESES[m - 1], anio: a };
}

/** "Hoy", "Mañana", "En 5 días", "Venció hace 3 días" */
export function enDias(dias: number): string {
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Mañana';
  if (dias > 1) return `En ${dias} días`;
  return dias === -1 ? 'Venció ayer' : `Venció hace ${-dias} días`;
}

/** Hoy como 'YYYY-MM-DD' en la hora del teléfono */
export function hoyISO(): string {
  const h = new Date();
  return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
}
