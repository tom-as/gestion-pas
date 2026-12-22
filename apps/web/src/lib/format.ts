/**
 * Helpers de formato usados en toda la app.
 */

/** Formatea una fecha ISO ('YYYY-MM-DD' o timestamp completo) o Date al estilo dd/mm/aaaa */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  // Una fecha sola se interpreta en hora local para no correrse un día por la zona horaria
  const d = typeof value === 'string'
    ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value + 'T00:00:00' : value)
    : value;
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** Formatea número como moneda argentina */
export function formatMoney(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return '—';
  return `$${Number(value).toLocaleString('es-AR', { minimumFractionDigits: 2 })}`;
}
