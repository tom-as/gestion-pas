import { TipoBien } from '@gestion-pas/types';

export interface BienCompleto {
  id: string; tipo: TipoBien; sumaAsegurada: number | null;
  patente: string | null; marca: string | null; modelo: string | null;
  version: string | null; anioFabricacion: number | null;
  tieneGnc: boolean | null; uso: string | null; accesoriosDeclarados?: string | null;
  asegurado?: { id: string; nombre: string };
}

/** Datos que le faltan a un bien */
export function camposFaltantes(b: BienCompleto): string[] {
  const faltan: string[] = [];
  if (b.tipo === TipoBien.AUTOMOTOR) {
    if (!b.patente) faltan.push('patente');
    if (!b.marca) faltan.push('marca');
    if (!b.modelo) faltan.push('modelo');
    if (!b.anioFabricacion) faltan.push('año');
  }
  if (b.sumaAsegurada === null) faltan.push('suma asegurada');
  return faltan;
}

export function textoFaltantes(faltan: string[]): string {
  const lista = faltan.length > 1 ? `${faltan.slice(0, -1).join(', ')} y ${faltan[faltan.length - 1]}` : faltan[0];
  return `${faltan.length > 1 ? 'Faltan' : 'Falta'} ${lista}`;
}
