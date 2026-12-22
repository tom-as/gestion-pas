import { EntidadDocumento, TipoDocumento } from '@gestion-pas/types';
import api from '@/lib/api';

export interface Documento {
  id: string; tipo: TipoDocumento; entidadVinculada: EntidadDocumento;
  archivoUrl: string; tramiteContexto: string | null; fechaIncorporacion: string;
}

export const TIPO_DOCUMENTO: Record<TipoDocumento, string> = {
  [TipoDocumento.POLIZA]: 'Póliza',
  [TipoDocumento.COMPROBANTE_PAGO]: 'Comprobante de pago',
  [TipoDocumento.FOTOGRAFIA_DANOS]: 'Fotografía de daños',
  [TipoDocumento.DOCUMENTACION_PERSONAL]: 'Documentación personal',
  [TipoDocumento.FACTURA_ACCESORIOS]: 'Factura de accesorios',
};

/** Archivos subidos a nuestro servidor (desde la app): requieren el JWT para descargarse */
const PREFIJO_ARCHIVO_PROPIO = '/api/documentos/archivo/';

export async function abrirDocumento(url: string) {
  if (!url.startsWith(PREFIJO_ARCHIVO_PROPIO)) {
    window.open(url, '_blank', 'noreferrer');
    return;
  }
  // La pestaña se abre antes de la descarga para que el navegador no la bloquee
  const pestania = window.open('', '_blank');
  try {
    const { data } = await api.get<Blob>(url.replace(/^\/api/, ''), { responseType: 'blob' });
    const objectUrl = URL.createObjectURL(data);
    if (pestania) pestania.location.href = objectUrl;
    else window.location.href = objectUrl;
  } catch {
    pestania?.close();
    alert('No se pudo abrir el archivo.');
  }
}
