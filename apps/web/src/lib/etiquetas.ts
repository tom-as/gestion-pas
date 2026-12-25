// como se muestra cada estado o tipo
const ETIQUETAS: Record<string, string> = {
  colision: 'Colisión',
  robo_total: 'Robo total',
  robo_autopartes: 'Robo de autopartes',
  en_gestion: 'En gestión',
  facturacion: 'Facturación',
  cambio_cobertura: 'Cambio de cobertura',
  cambio_beneficiario: 'Cambio de beneficiario',
  cambio_suma_asegurada: 'Cambio de suma asegurada',
  suspension_por_mora: 'Suspensión por mora',
  refacturacion: 'Refacturación',
  debito_automatico: 'Débito automático',
  sumaAsegurada: 'suma asegurada',
  anioFabricacion: 'año',
};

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

export function nombreBien(b: BienDescribible): string {
  if (b.tipo !== 'automotor') return etiqueta(b.tipo);
  return [b.marca, b.modelo].filter(Boolean).join(' ') || 'Vehículo';
}

export function descripcionBien(b: BienDescribible): string {
  return [nombreBien(b), b.patente].filter(Boolean).join(', ');
}
