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

export function importeCorto(n: number): string {
  const corto = (x: number) => x.toLocaleString('es-AR', { maximumFractionDigits: 1 });
  if (n >= 1_000_000) return `$${corto(n / 1_000_000)} M`;
  if (n >= 1_000) return `$${corto(n / 1_000)} mil`;
  return formatImporte(n);
}
