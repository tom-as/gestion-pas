import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { EntidadDocumento, TipoDocumento } from '@gestion-pas/types';
import api from '../lib/api';
import { useAuthContext } from '../context/AuthContext';
import { formatDate } from '../lib/format';
import Boton from './Boton';
import { Campo, Chips, Entrada } from './Formulario';
import Texto from './Texto';
import { colors, MARGEN, TOQUE } from '../theme/tokens';

/* ── Tipos ───────────────────────────────────────────────────────────────── */

interface Documento {
  id: string;
  tipo: TipoDocumento;
  archivoUrl: string;
  tramiteContexto: string | null;
  fechaIncorporacion: string;
}

interface Props {
  entidad: EntidadDocumento.SINIESTRO | EntidadDocumento.RECLAMO;
  entidadId: string;
}

interface FotoElegida {
  uri: string;
  mimeType: string;
}

const TIPO_LABEL: Record<TipoDocumento, string> = {
  [TipoDocumento.FOTOGRAFIA_DANOS]: 'Fotografía de daños',
  [TipoDocumento.DOCUMENTACION_PERSONAL]: 'Documentación personal',
  [TipoDocumento.COMPROBANTE_PAGO]: 'Comprobante de pago',
  [TipoDocumento.FACTURA_ACCESORIOS]: 'Factura de accesorios',
  [TipoDocumento.POLIZA]: 'Póliza',
};

const TIPOS_POR_ENTIDAD: Record<Props['entidad'], TipoDocumento[]> = {
  [EntidadDocumento.SINIESTRO]: [
    TipoDocumento.FOTOGRAFIA_DANOS,
    TipoDocumento.DOCUMENTACION_PERSONAL,
    TipoDocumento.FACTURA_ACCESORIOS,
  ],
  [EntidadDocumento.RECLAMO]: [
    TipoDocumento.COMPROBANTE_PAGO,
    TipoDocumento.DOCUMENTACION_PERSONAL,
    TipoDocumento.POLIZA,
  ],
};

/* ── URLs de archivos ────────────────────────────────────────────────────── */

/** Archivos guardados en nuestro servidor: archivoUrl es relativa ("/api/documentos/archivo/…") */
const esArchivoPropio = (url: string) => url.startsWith('/api/');

const API_ORIGIN = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/api\/?$/, '');

const esImagen = (url: string) => /\.(jpe?g|png)$/i.test(url);

/* ── Elección de la foto ─────────────────────────────────────────────────── */

const OPCIONES_FOTO: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: 0.7, // reduce el peso y convierte a JPEG (también las HEIC de iOS)
};

async function elegirFoto(origen: 'camara' | 'galeria'): Promise<FotoElegida | null> {
  const permiso =
    origen === 'camara'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permiso.granted) {
    Alert.alert(
      'Permiso necesario',
      origen === 'camara'
        ? 'Habilitá el acceso a la cámara desde la configuración del teléfono.'
        : 'Habilitá el acceso a las fotos desde la configuración del teléfono.',
    );
    return null;
  }
  const resultado =
    origen === 'camara'
      ? await ImagePicker.launchCameraAsync(OPCIONES_FOTO)
      : await ImagePicker.launchImageLibraryAsync(OPCIONES_FOTO);
  if (resultado.canceled || !resultado.assets[0]) return null;

  const asset = resultado.assets[0];
  return { uri: asset.uri, mimeType: asset.mimeType === 'image/png' ? 'image/png' : 'image/jpeg' };
}

/* ── Componente ──────────────────────────────────────────────────────────── */

export default function AdjuntosSection({ entidad, entidadId }: Props) {
  const { token } = useAuthContext();
  const qc = useQueryClient();
  const queryKey = ['documentos', entidad, entidadId];

  const [foto, setFoto] = useState<FotoElegida | null>(null);
  const [tipo, setTipo] = useState<TipoDocumento>(TIPOS_POR_ENTIDAD[entidad][0]);
  const [descripcion, setDescripcion] = useState('');
  const [ampliada, setAmpliada] = useState<string | null>(null);

  const { data: documentos = [], isLoading } = useQuery<Documento[]>({
    queryKey,
    queryFn: () =>
      api.get('/documentos', { params: { entidad, entidadId } }).then((r) => r.data),
  });

  const subir = useMutation({
    mutationFn: (f: FotoElegida) => {
      const form = new FormData();
      form.append('archivo', {
        uri: f.uri,
        name: f.mimeType === 'image/png' ? 'foto.png' : 'foto.jpg',
        type: f.mimeType,
      } as unknown as Blob);
      form.append('tipo', tipo);
      form.append('entidadVinculada', entidad);
      form.append('entidadId', entidadId);
      if (descripcion.trim()) form.append('tramiteContexto', descripcion.trim());
      return api.post('/documentos/archivo', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey });
      cerrarFormulario();
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message;
      Alert.alert(
        'No se pudo subir la foto',
        typeof msg === 'string' ? msg : 'Revisá la conexión e intentá de nuevo.',
      );
    },
  });

  const cerrarFormulario = () => {
    setFoto(null);
    setDescripcion('');
    setTipo(TIPOS_POR_ENTIDAD[entidad][0]);
  };

  const agregar = () => {
    const elegir = async (origen: 'camara' | 'galeria') => {
      const f = await elegirFoto(origen);
      if (f) setFoto(f);
    };
    Alert.alert('Agregar foto', undefined, [
      { text: 'Sacar foto', onPress: () => elegir('camara') },
      { text: 'Elegir de la galería', onPress: () => elegir('galeria') },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  const abrir = (d: Documento) => {
    if (!esArchivoPropio(d.archivoUrl)) {
      Linking.openURL(d.archivoUrl).catch(() =>
        Alert.alert('No se pudo abrir', 'El enlace del documento no es válido.'),
      );
    } else if (esImagen(d.archivoUrl)) {
      setAmpliada(d.archivoUrl);
    } else {
      Alert.alert('Documento PDF', 'Los archivos PDF se pueden abrir desde la versión web.');
    }
  };

  const fuenteImagen = (url: string) => ({
    uri: API_ORIGIN + url,
    headers: { Authorization: `Bearer ${token}` },
  });

  return (
    <View>
      <View style={styles.cabecera}>
        <Texto variante="subtitulo">Fotos y documentos</Texto>
        <Pressable onPress={agregar} style={({ pressed }) => [styles.agregar, pressed && { opacity: 0.6 }]} accessibilityRole="button" accessibilityLabel="Agregar foto">
          <Ionicons name="camera-outline" size={20} color={colors.ink} />
          <Texto variante="negrita">Agregar</Texto>
        </Pressable>
      </View>

      {isLoading && <ActivityIndicator color={colors.ink} style={styles.cargando} />}
      {!isLoading && documentos.length === 0 && <Texto variante="mut">Todavía no hay fotos ni documentos.</Texto>}

      <View style={styles.grilla}>
        {documentos.map((d) => (
          <Pressable key={d.id} style={styles.celda} onPress={() => abrir(d)} accessibilityRole="button"
            accessibilityLabel={`${TIPO_LABEL[d.tipo]}, ${formatDate(d.fechaIncorporacion)}`}>
            {esArchivoPropio(d.archivoUrl) && esImagen(d.archivoUrl) ? (
              <Image source={fuenteImagen(d.archivoUrl)} style={styles.miniatura} />
            ) : (
              <View style={[styles.miniatura, styles.icono]}>
                <Ionicons name={esArchivoPropio(d.archivoUrl) ? 'document-text-outline' : 'link-outline'} size={28} color={colors.ink} />
              </View>
            )}
            <Texto variante="negrita" style={styles.nombre} numberOfLines={2}>{d.tramiteContexto || TIPO_LABEL[d.tipo]}</Texto>
            <Texto variante="mut" style={styles.nombre}>{formatDate(d.fechaIncorporacion)}</Texto>
          </Pressable>
        ))}
      </View>

      {/* Confirmación antes de subir */}
      <Modal visible={!!foto} animationType="slide" transparent onRequestClose={cerrarFormulario}>
        <KeyboardAvoidingView style={styles.velo} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView style={styles.hoja} contentContainerStyle={styles.hojaContenido} keyboardShouldPersistTaps="handled">
            <Texto variante="subtitulo" style={styles.hojaTitulo}>Adjuntar foto</Texto>
            {foto && <Image source={{ uri: foto.uri }} style={styles.vistaPrevia} resizeMode="cover" />}
            <Campo label="Tipo de documento">
              <Chips opciones={TIPOS_POR_ENTIDAD[entidad].map((t) => ({ id: t, texto: TIPO_LABEL[t] }))} value={tipo} onChange={setTipo} />
            </Campo>
            <Campo label="Descripción">
              <Entrada accessibilityLabel="Descripción" value={descripcion} onChangeText={setDescripcion} placeholder="Frente del vehículo" maxLength={300} />
            </Campo>
            <View style={styles.acciones}>
              <Boton texto="Subir" cargando={subir.isPending} onPress={() => foto && subir.mutate(foto)} />
              <Boton texto="Cancelar" variante="secundario" disabled={subir.isPending} onPress={cerrarFormulario} />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* Foto ampliada */}
      <Modal visible={!!ampliada} transparent animationType="fade" onRequestClose={() => setAmpliada(null)}>
        <Pressable style={styles.visor} onPress={() => setAmpliada(null)} accessibilityRole="button" accessibilityLabel="Cerrar foto">
          {ampliada && <Image source={fuenteImagen(ampliada)} style={styles.visorImagen} resizeMode="contain" />}
          <View style={styles.visorCerrar}><Ionicons name="close" size={28} color={colors.sobreInk} /></View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 6 },
  agregar: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: TOQUE },
  cargando: { paddingVertical: 24 },
  grilla: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 },
  celda: { width: '33.333%', padding: 5 },
  miniatura: { width: '100%', aspectRatio: 1, borderRadius: 8, backgroundColor: colors.panel, marginBottom: 6 },
  icono: { alignItems: 'center', justifyContent: 'center' },
  nombre: { fontSize: 14, lineHeight: 19 },
  velo: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.velo },
  hoja: { flexGrow: 0, maxHeight: '92%', backgroundColor: colors.panel, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  hojaContenido: { padding: MARGEN, paddingBottom: 40 },
  hojaTitulo: { marginBottom: 14 },
  vistaPrevia: { width: '100%', aspectRatio: 4 / 3, borderRadius: 8, backgroundColor: colors.suave, marginBottom: 20 },
  acciones: { gap: 10 },
  visor: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.95)', justifyContent: 'center' },
  visorImagen: { width: '100%', height: '80%' },
  visorCerrar: { position: 'absolute', top: 56, right: MARGEN },
});
