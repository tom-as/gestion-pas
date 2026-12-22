import { Alert, Linking, Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { startActivityAsync } from 'expo-intent-launcher';
import { shareAsync } from 'expo-sharing';
import { TipoDocumento } from '@gestion-pas/types';
import { getToken } from './auth';

export interface Documento {
  id: string;
  tipo: TipoDocumento;
  archivoUrl: string;
  tramiteContexto: string | null;
  fechaIncorporacion: string;
}

export const TIPO_LABEL: Record<TipoDocumento, string> = {
  [TipoDocumento.FOTOGRAFIA_DANOS]: 'Fotografía de daños',
  [TipoDocumento.DOCUMENTACION_PERSONAL]: 'Documentación personal',
  [TipoDocumento.COMPROBANTE_PAGO]: 'Comprobante de pago',
  [TipoDocumento.FACTURA_ACCESORIOS]: 'Factura de accesorios',
  [TipoDocumento.POLIZA]: 'Póliza',
  [TipoDocumento.ENDOSO]: 'Endoso',
};

/** Archivos guardados en nuestro servidor: archivoUrl es relativa ("/api/documentos/archivo/…") */
export const esArchivoPropio = (url: string) => url.startsWith('/api/');

export const API_ORIGIN = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/api\/?$/, '');

const FLAG_GRANT_READ_URI_PERMISSION = 1;

/** Abre un enlace externo, o descarga un PDF propio y lo muestra con el visor del teléfono */
export async function abrirDocumento(url: string): Promise<void> {
  if (!esArchivoPropio(url)) {
    await Linking.openURL(url).catch(() => Alert.alert('No se pudo abrir', 'El enlace del documento no es válido.'));
    return;
  }
  try {
    const destino = new File(Paths.cache, url.split('/').pop()!);
    const archivo = await File.downloadFileAsync(API_ORIGIN + url, destino, {
      headers: { Authorization: `Bearer ${await getToken()}` },
      idempotent: true,
    });
    const compartir = () => shareAsync(archivo.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
    if (Platform.OS !== 'android') return await compartir();
    // Sin un visor de PDF instalado, Android rechaza la apertura: queda la opción de compartirlo
    await startActivityAsync('android.intent.action.VIEW', {
      data: archivo.contentUri, type: 'application/pdf', flags: FLAG_GRANT_READ_URI_PERMISSION,
    }).catch(compartir);
  } catch {
    Alert.alert('No se pudo abrir el PDF', 'Revisá la conexión e intentá de nuevo.');
  }
}
