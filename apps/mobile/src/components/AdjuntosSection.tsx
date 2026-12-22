/**
 * AdjuntosSection — fotos y documentos de un siniestro o reclamo.
 * GET /documentos?entidad=&entidadId= para listar y
 * POST /documentos/archivo (multipart) para subir una foto de la cámara o la galería.
 * Los archivos subidos al servidor se descargan con el JWT del usuario.
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  Pressable,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { EntidadDocumento, TipoDocumento } from '@gestion-pas/types';
import api from '../lib/api';
import { useAuthContext } from '../context/AuthContext';
import { formatDate } from '../lib/format';
import { colors, font, spacing, radius, touch } from '../theme/tokens';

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
    <View style={styles.container}>
      {/* Encabezado */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Fotos y documentos</Text>
        {documentos.length > 0 && (
          <View style={styles.countBadge}>
            <Text style={styles.countText}>{documentos.length}</Text>
          </View>
        )}
        <Pressable
          onPress={agregar}
          style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.7 }]}
          accessibilityLabel="Agregar foto"
          hitSlop={8}
        >
          <Ionicons name="camera-outline" size={16} color={colors.accent} />
          <Text style={styles.addText}>Agregar</Text>
        </Pressable>
      </View>

      {/* Contenido */}
      {isLoading ? (
        <ActivityIndicator color={colors.accent} style={{ paddingVertical: spacing.xl }} />
      ) : documentos.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Text style={styles.empty}>Sin fotos ni documentos</Text>
          <Text style={styles.emptyHint}>Tocá Agregar para sacar una foto o elegirla de la galería.</Text>
        </View>
      ) : (
        <View style={styles.grid}>
          {documentos.map((d) => (
            <Pressable
              key={d.id}
              style={styles.tile}
              onPress={() => abrir(d)}
              accessibilityLabel={`${TIPO_LABEL[d.tipo]}, ${formatDate(d.fechaIncorporacion)}`}
            >
              {esArchivoPropio(d.archivoUrl) && esImagen(d.archivoUrl) ? (
                <Image source={fuenteImagen(d.archivoUrl)} style={styles.thumb} />
              ) : (
                <View style={[styles.thumb, styles.thumbIcon]}>
                  <Ionicons
                    name={esArchivoPropio(d.archivoUrl) ? 'document-text-outline' : 'link-outline'}
                    size={26}
                    color={colors.textMuted}
                  />
                </View>
              )}
              <Text style={styles.tileLabel} numberOfLines={1}>
                {d.tramiteContexto || TIPO_LABEL[d.tipo]}
              </Text>
              <Text style={styles.tileDate}>{formatDate(d.fechaIncorporacion)}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {/* Confirmación antes de subir */}
      <Modal visible={!!foto} animationType="slide" transparent onRequestClose={cerrarFormulario}>
        <View style={styles.sheetBackdrop}>
          <ScrollView style={styles.sheet} contentContainerStyle={styles.sheetContent} keyboardShouldPersistTaps="handled">
            <Text style={styles.sheetTitle}>Adjuntar foto</Text>
            {foto && <Image source={{ uri: foto.uri }} style={styles.preview} resizeMode="cover" />}

            <Text style={styles.fieldLabel}>Tipo de documento</Text>
            <View style={styles.chips}>
              {TIPOS_POR_ENTIDAD[entidad].map((t) => (
                <Pressable
                  key={t}
                  onPress={() => setTipo(t)}
                  style={[styles.chip, tipo === t && styles.chipActive]}
                  accessibilityState={{ selected: tipo === t }}
                >
                  <Text style={[styles.chipText, tipo === t && styles.chipTextActive]}>{TIPO_LABEL[t]}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Descripción (opcional)</Text>
            <TextInput
              style={styles.input}
              value={descripcion}
              onChangeText={setDescripcion}
              placeholder="Ej.: frente del vehículo"
              placeholderTextColor={colors.textFaint}
              maxLength={300}
            />

            <View style={styles.sheetActions}>
              <Pressable style={[styles.btn, styles.btnSecondary]} onPress={cerrarFormulario} disabled={subir.isPending}>
                <Text style={styles.btnSecondaryText}>Cancelar</Text>
              </Pressable>
              <Pressable
                style={[styles.btn, styles.btnPrimary, subir.isPending && { opacity: 0.6 }]}
                onPress={() => foto && subir.mutate(foto)}
                disabled={subir.isPending}
              >
                {subir.isPending
                  ? <ActivityIndicator color={colors.bg} />
                  : <Text style={styles.btnPrimaryText}>Subir</Text>}
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Foto ampliada */}
      <Modal visible={!!ampliada} transparent animationType="fade" onRequestClose={() => setAmpliada(null)}>
        <Pressable style={styles.viewer} onPress={() => setAmpliada(null)} accessibilityLabel="Cerrar foto">
          {ampliada && <Image source={fuenteImagen(ampliada)} style={styles.viewerImage} resizeMode="contain" />}
          <View style={styles.viewerClose}>
            <Ionicons name="close" size={26} color={colors.textPrimary} />
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

/* ── Estilos ─────────────────────────────────────────────────────────────── */

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.base,
    overflow: 'hidden',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  headerTitle: {
    color: colors.textPrimary,
    fontSize: font.sm,
    fontWeight: font.semibold,
    flex: 1,
  },
  countBadge: {
    backgroundColor: colors.overlay,
    borderRadius: radius.full,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  countText: {
    color: colors.textFaint,
    fontSize: font.xs,
    fontWeight: font.semibold,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    backgroundColor: colors.accentDim,
  },
  addText: { color: colors.accent, fontSize: font.sm, fontWeight: font.semibold },

  emptyWrap: { alignItems: 'center', paddingVertical: spacing.xl, paddingHorizontal: spacing.base },
  empty: { color: colors.textFaint, fontSize: font.sm, fontWeight: font.medium },
  emptyHint: { color: colors.textFaint, fontSize: font.xs, marginTop: spacing.xs, textAlign: 'center' },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: spacing.sm,
  },
  tile: { width: '33.33%', padding: spacing.xs },
  thumb: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: radius.sm,
    backgroundColor: colors.overlay,
  },
  thumbIcon: { alignItems: 'center', justifyContent: 'center' },
  tileLabel: { color: colors.textSecondary, fontSize: font.xs, marginTop: spacing.xs },
  tileDate: { color: colors.textFaint, fontSize: font.xs },

  sheetBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    maxHeight: '90%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  sheetContent: { padding: spacing.lg, paddingBottom: spacing.xxl },
  sheetTitle: { color: colors.textPrimary, fontSize: font.lg, fontWeight: font.bold, marginBottom: spacing.md },
  preview: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: radius.md,
    backgroundColor: colors.overlay,
    marginBottom: spacing.base,
  },
  fieldLabel: {
    color: colors.textMuted,
    fontSize: font.sm,
    fontWeight: font.medium,
    marginBottom: spacing.sm,
    marginTop: spacing.sm,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  chipActive: { borderColor: colors.accent, backgroundColor: colors.accentDim },
  chipText: { color: colors.textSecondary, fontSize: font.sm },
  chipTextActive: { color: colors.accent, fontWeight: font.semibold },
  input: {
    minHeight: touch.min,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    color: colors.textPrimary,
    fontSize: font.base,
    backgroundColor: colors.bg,
  },
  sheetActions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl },
  btn: {
    flex: 1,
    minHeight: touch.min,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimary: { backgroundColor: colors.accent },
  btnPrimaryText: { color: colors.bg, fontSize: font.md, fontWeight: font.bold },
  btnSecondary: { borderWidth: 1, borderColor: colors.borderStrong },
  btnSecondaryText: { color: colors.textSecondary, fontSize: font.md, fontWeight: font.semibold },

  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center' },
  viewerImage: { width: '100%', height: '80%' },
  viewerClose: { position: 'absolute', top: 56, right: spacing.lg },
});
