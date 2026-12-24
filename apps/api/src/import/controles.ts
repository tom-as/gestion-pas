import { hoyISO } from '../common/fechas';
import { IMPORTE_MAXIMO } from '../common/validaciones';

/** Recibe una celda con contenido y devuelve qué tiene mal, o null si sirve */
export type Control = (valor: string) => string | null;

export const texto = (maximo = Infinity): Control => (v) =>
  v.length > maximo ? `supera los ${maximo} caracteres` : null;

export const opcion = (valores: Record<string, string>): Control => (v) =>
  Object.values(valores).includes(v) ? null : `"${v}" no es válido, tiene que ser: ${Object.values(valores).join(', ')}`;

export const entero = (minimo: number, maximo: number): Control => (v) =>
  /^\d+$/.test(v) && Number(v) >= minimo && Number(v) <= maximo ? null : `"${v}" tiene que ser un número entero entre ${minimo} y ${maximo}`;

export const importe: Control = (v) => {
  if (!/^\d+(\.\d+)?$/.test(v)) return `"${v}" tiene que ser un número con punto decimal, por ejemplo 1500.50`;
  return Number(v) > IMPORTE_MAXIMO ? `"${v}" es demasiado grande` : null;
};

export const fecha: Control = (v) => {
  const d = new Date(`${v}T00:00:00Z`);
  // La vuelta a texto descarta los días que no existen, como 2026-02-31
  const existe = /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(d.getTime()) && d.toISOString().startsWith(v);
  return existe ? null : `"${v}" no es una fecha válida, el formato es AAAA-MM-DD`;
};

export const fechaNoFutura: Control = (v) => fecha(v) ?? (v > hoyISO() ? `"${v}" no puede ser una fecha futura` : null);

export const hora: Control = (v) =>
  /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(v) ? null : `"${v}" no es una hora válida, el formato es HH:MM`;

export const uuid: Control = (v) =>
  /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v) ? null : `"${v}" no es un identificador válido`;
