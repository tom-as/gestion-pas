/** Textos visibles para los valores internos (enums) que devuelve la API. */
const ETIQUETAS: Record<string, string> = {
  // Siniestros
  colision: 'Colisión',
  robo_total: 'Robo total',
  robo_autopartes: 'Robo de autopartes',
  en_gestion: 'En gestión',
  // Reclamos
  facturacion: 'Facturación',
  // Endosos
  cambio_cobertura: 'Cambio de cobertura',
  cambio_beneficiario: 'Cambio de beneficiario',
  cambio_suma_asegurada: 'Cambio de suma asegurada',
  suspension_por_mora: 'Suspensión por mora',
  refacturacion: 'Refacturación',
  // Pagos
  debito_automatico: 'Débito automático',
  // Datos de un bien
  sumaAsegurada: 'suma asegurada',
  anioFabricacion: 'año',
};

/** 'en_gestion' → 'En gestión'; lo que no está en la lista se muestra con mayúscula inicial */
export function etiqueta(valor: string | null | undefined): string {
  if (!valor) return '—';
  if (ETIQUETAS[valor]) return ETIQUETAS[valor];
  const texto = valor.replace(/_/g, ' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

interface BienDescribible {
  tipo: string;
  marca?: string | null;
  modelo?: string | null;
  patente?: string | null;
}

/** 'Peugeot 208', 'Vehículo' si no tiene marca ni modelo, o el tipo de bien */
export function nombreBien(b: BienDescribible): string {
  if (b.tipo !== 'automotor') return etiqueta(b.tipo);
  return [b.marca, b.modelo].filter(Boolean).join(' ') || 'Vehículo';
}

/** 'Peugeot 208, AB123CD' */
export function descripcionBien(b: BienDescribible): string {
  return [nombreBien(b), b.patente].filter(Boolean).join(', ');
}
