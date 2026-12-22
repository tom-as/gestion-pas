/**
 * CommentThread — hilo de comentarios para siniestros y reclamos.
 * Misma lógica que la web: GET/POST /:entidad/:id/comentarios
 * Burbujas diferenciadas por perfil del autor (propio vs. ajeno).
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../lib/api';
import { useAuthContext } from '../context/AuthContext';
import { colors, font, spacing, radius } from '../theme/tokens';

/* ── Tipos ───────────────────────────────────────────────────────────────── */

interface Comentario {
  id: string;
  texto: string;
  creadoEn: string;
  autor: { id: string; perfil: string };
}

interface Props {
  entidad: 'siniestros' | 'reclamos';
  entidadId: string;
}

/* ── Formato de fecha ────────────────────────────────────────────────────── */

function fmtFechaHora(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

/* ── Burbuja ─────────────────────────────────────────────────────────────── */

function Burbuja({ comentario, esPropio }: { comentario: Comentario; esPropio: boolean }) {
  const perfilLabel =
    comentario.autor.perfil === 'asegurado'  ? 'Asegurado'  :
    comentario.autor.perfil === 'productor'  ? 'Productor'  : 'Organizador';

  return (
    <View style={[bubbleStyles.wrapper, esPropio ? bubbleStyles.wrapperRight : bubbleStyles.wrapperLeft]}>
      <Text style={bubbleStyles.meta}>
        {perfilLabel} · {fmtFechaHora(comentario.creadoEn)}
      </Text>
      <View style={[bubbleStyles.bubble, esPropio ? bubbleStyles.bubbleOwn : bubbleStyles.bubbleOther]}>
        <Text style={[bubbleStyles.text, esPropio ? bubbleStyles.textOwn : bubbleStyles.textOther]}>
          {comentario.texto}
        </Text>
      </View>
    </View>
  );
}

const bubbleStyles = StyleSheet.create({
  wrapper: {
    maxWidth: '78%',
    marginBottom: spacing.sm,
  },
  wrapperRight: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  wrapperLeft:  { alignSelf: 'flex-start', alignItems: 'flex-start' },

  meta: {
    color: colors.textFaint,
    fontSize: font.xs,
    marginBottom: 3,
    paddingHorizontal: 4,
  },

  bubble: {
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  bubbleOwn: {
    backgroundColor: '#00d4ff22',
    borderWidth: 1,
    borderColor: '#00d4ff30',
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: 4,
  },

  text: { fontSize: font.base, lineHeight: font.base * 1.55 },
  textOwn:   { color: colors.textPrimary },
  textOther: { color: colors.textSecondary },
});

/* ── CommentThread ───────────────────────────────────────────────────────── */

export default function CommentThread({ entidad, entidadId }: Props) {
  const { user } = useAuthContext();
  const qc = useQueryClient();
  const [texto, setTexto] = useState('');
  const listRef = useRef<FlatList<Comentario>>(null);

  const queryKey = ['comentarios', entidad, entidadId];

  const { data: comentarios = [], isLoading } = useQuery<Comentario[]>({
    queryKey,
    queryFn: () => api.get(`/${entidad}/${entidadId}/comentarios`).then((r) => r.data),
    refetchInterval: 15_000,
  });

  // Scroll al último comentario cuando llegan nuevos
  useEffect(() => {
    if (comentarios.length > 0) {
      setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [comentarios.length]);

  const mutation = useMutation({
    mutationFn: (t: string) =>
      api.post(`/${entidad}/${entidadId}/comentarios`, { texto: t }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey });
      setTexto('');
    },
  });

  function handleSend() {
    const trimmed = texto.trim();
    if (!trimmed || mutation.isPending) return;
    mutation.mutate(trimmed);
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <View style={styles.container}>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Comentarios</Text>
          {comentarios.length > 0 && (
            <View style={styles.countBadge}>
              <Text style={styles.countText}>{comentarios.length}</Text>
            </View>
          )}
        </View>

        {/* Hilo */}
        <View style={styles.thread}>
          {isLoading && (
            <View style={styles.centered}>
              <ActivityIndicator color={colors.accent} size="small" />
            </View>
          )}

          {!isLoading && comentarios.length === 0 && (
            <View style={styles.centered}>
              <Text style={styles.empty}>Sin comentarios todavía.</Text>
              <Text style={styles.emptyHint}>Sé el primero en escribir.</Text>
            </View>
          )}

          {!isLoading && comentarios.length > 0 && (
            <FlatList
              ref={listRef}
              data={comentarios}
              keyExtractor={(c) => c.id}
              renderItem={({ item }) => (
                <Burbuja
                  comentario={item}
                  esPropio={item.autor.perfil === user?.perfil}
                />
              )}
              style={styles.list}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
            />
          )}
        </View>

        {/* Input */}
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            placeholder="Escribí un comentario…"
            placeholderTextColor={colors.textFaint}
            value={texto}
            onChangeText={setTexto}
            multiline
            maxLength={2000}
            editable={!mutation.isPending}
            returnKeyType="default"
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!texto.trim() || mutation.isPending) && styles.sendBtnDisabled]}
            onPress={handleSend}
            disabled={!texto.trim() || mutation.isPending}
            activeOpacity={0.75}
          >
            {mutation.isPending ? (
              <ActivityIndicator color={colors.bg} size="small" />
            ) : (
              <Text style={styles.sendIcon}>↑</Text>
            )}
          </TouchableOpacity>
        </View>

      </View>
    </KeyboardAvoidingView>
  );
}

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

  thread: {
    minHeight: 120,
    maxHeight: 320,
  },
  list: { flex: 1 },
  listContent: {
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
  },

  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
  empty: {
    color: colors.textFaint,
    fontSize: font.sm,
    fontWeight: font.medium,
  },
  emptyHint: {
    color: colors.textFaint,
    fontSize: font.xs,
    marginTop: 4,
  },

  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: Platform.OS === 'ios' ? spacing.sm : spacing.xs,
    color: colors.textPrimary,
    fontSize: font.base,
    maxHeight: 100,
    minHeight: 40,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.35,
  },
  sendIcon: {
    color: colors.bg,
    fontSize: font.lg,
    fontWeight: font.bold,
    lineHeight: font.lg,
  },
});
