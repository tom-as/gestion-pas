export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  // hora local, sino se corre un dia
  const d = typeof value === 'string'
    ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value + 'T00:00:00' : value)
    : value;
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatImporte(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return '—';
  const n = Number(value);
  return `$${n.toLocaleString('es-AR', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

// acepta 75000, 75.000 y 75.000,50
export function aNumero(texto: string): number | null {
  const t = texto.trim();
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) return Number(t.replace(/\./g, '').replace(',', '.'));
  if (/^\d+([.,]\d{1,2})?$/.test(t)) return Number(t.replace(',', '.'));
  return null;
}

export function importeCorto(n: number): string {
  const corto = (x: number) => String(Math.round(x * 10) / 10).replace('.', ',');
  if (n >= 1_000_000) return `$${corto(n / 1_000_000)} M`;
  if (n >= 1_000) return `$${corto(n / 1_000)} mil`;
  return formatImporte(n);
}
