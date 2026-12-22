import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../lib/api';
import { useAuthContext } from '../context/AuthContext';
import { etiqueta } from '../lib/etiquetas';
import Boton from './Boton';
import { Aviso, Entrada } from './Formulario';
import Texto from './Texto';
import { colors } from '../theme/tokens';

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

function Burbuja({ comentario, esPropio }: { comentario: Comentario; esPropio: boolean }) {
  return (
    <View style={[styles.burbuja, esPropio ? styles.derecha : styles.izquierda]}>
      <Texto variante="mut" style={styles.autor}>{etiqueta(comentario.autor.perfil)}, {fmtFechaHora(comentario.creadoEn)}</Texto>
      <View style={[styles.globo, esPropio && styles.globoPropio]}>
        <Texto style={esPropio && { color: colors.sobreInk }}>{comentario.texto}</Texto>
      </View>
    </View>
  );
}

/** Hilo de comentarios de un siniestro o reclamo: GET y POST /:entidad/:id/comentarios */
export default function CommentThread({ entidad, entidadId }: Props) {
  const { user } = useAuthContext();
  const qc = useQueryClient();
  const [texto, setTexto] = useState('');
  const queryKey = ['comentarios', entidad, entidadId];

  const { data: comentarios = [], isLoading } = useQuery<Comentario[]>({
    queryKey,
    queryFn: () => api.get(`/${entidad}/${entidadId}/comentarios`).then((r) => r.data),
    refetchInterval: 15_000,
  });

  const enviar = useMutation({
    mutationFn: (t: string) => api.post(`/${entidad}/${entidadId}/comentarios`, { texto: t }),
    onSuccess: () => { qc.invalidateQueries({ queryKey }); setTexto(''); },
  });

  return (
    <View>
      <Texto variante="subtitulo" style={styles.titulo}>Comentarios</Texto>
      {!isLoading && comentarios.length === 0 && <Texto variante="mut">Todavía no hay comentarios.</Texto>}
      <View style={styles.hilo}>
        {comentarios.map((c) => <Burbuja key={c.id} comentario={c} esPropio={c.autor.perfil === user?.perfil} />)}
      </View>
      <View style={styles.nuevo}>
        <Entrada accessibilityLabel="Nuevo comentario" placeholder="Escribí un comentario" value={texto} onChangeText={setTexto}
          multiline maxLength={2000} style={styles.entrada} />
        {enviar.isError && <Aviso>No se pudo enviar el comentario. Intentá de nuevo.</Aviso>}
        <Boton texto="Enviar" cargando={enviar.isPending} disabled={!texto.trim()} onPress={() => enviar.mutate(texto.trim())} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  titulo: { marginBottom: 10 },
  hilo: { gap: 16 },
  burbuja: { maxWidth: '85%', gap: 4 },
  derecha: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  izquierda: { alignSelf: 'flex-start' },
  autor: { fontSize: 14, lineHeight: 19 },
  globo: { backgroundColor: colors.suave, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  globoPropio: { backgroundColor: colors.ink },
  nuevo: { gap: 12, marginTop: 20 },
  entrada: { minHeight: 76 },
});
