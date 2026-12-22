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
  [TipoDocumento.ENDOSO]: 'Endoso',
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

/** Motivo por el que no se puede subir el archivo, o null si está bien */
export function errorPdf(archivo: File): string | null {
  if (archivo.type !== 'application/pdf') return 'El archivo tiene que ser un PDF.';
  if (archivo.size > 10 * 1024 * 1024) return 'El PDF supera los 10 MB.';
  return null;
}

export function subirPdfEndoso(endosoId: string, archivo: File) {
  const form = new FormData();
  form.append('tipo', TipoDocumento.ENDOSO);
  form.append('entidadVinculada', EntidadDocumento.ENDOSO);
  form.append('entidadId', endosoId);
  form.append('tramiteContexto', archivo.name.slice(-300));
  form.append('archivo', archivo);
  return api.post('/documentos/archivo', form);
}
