import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { EstadoCuota } from '@gestion-pas/types';
import api from '../../lib/api';
import { descripcionBien, etiqueta } from '../../lib/etiquetas';
import { diasHasta, partesFecha } from '../../lib/fechas';
import { formatDate, formatImporte } from '../../lib/format';
import { useSiniestrosDePoliza } from '../../hooks/useRelacionados';
import Datos from '../../components/Datos';
import DocumentosEndoso from '../../components/DocumentosEndoso';
import Enlace from '../../components/Enlace';
import ErrorState from '../../components/ErrorState';
import { EstadoTexto } from '../../components/Estado';
import { Fila } from '../../components/Lista';
import LoadingState from '../../components/LoadingState';
import Pantalla, { Banda, Bloque } from '../../components/Pantalla';
import Texto from '../../components/Texto';
import { colors } from '../../theme/tokens';

function Vigencia({ inicio, fin }: { inicio: string; fin: string }) {
  const faltan = diasHasta(fin);
  const transcurridos = -diasHasta(inicio);
  const avance = Math.min(100, Math.max(0, (transcurridos / (transcurridos + faltan)) * 100));

  let titulo = faltan === 0 ? 'La vigencia termina hoy' : faltan === 1 ? 'Falta 1 día de vigencia' : `Faltan ${faltan} días de vigencia`;
  if (faltan < 0) titulo = 'Vigencia terminada';
  else if (transcurridos < 0) titulo = `La vigencia empieza en ${-transcurridos} ${transcurridos === -1 ? 'día' : 'días'}`;

  return (
    <View>
      <Texto variante="subtitulo" style={faltan <= 30 && { color: colors.alerta }}>{titulo}</Texto>
      <View style={styles.barra}><View style={[styles.avance, { width: `${avance}%` }]} /></View>
      <View style={styles.entre}>
        <Texto>{formatDate(inicio)}</Texto>
        <Texto>{formatDate(fin)}</Texto>
      </View>
    </View>
  );
}

function CuotaCelda({ cuota }: { cuota: any }) {
  const { dia, mes } = partesFecha(cuota.fechaVencimiento);
  const conProblema = cuota.estado === EstadoCuota.RECHAZADA || cuota.estado === EstadoCuota.VENCIDA;
  const color = conProblema ? { color: colors.sobreAlerta } : undefined;
  return (
    <View style={styles.celda}>
      <View accessible accessibilityLabel={`Cuota ${cuota.numeroCuota}, ${dia} de ${mes}, ${etiqueta(cuota.estado)}, ${formatImporte(cuota.importe)}`}
        style={[styles.cuota, conProblema && styles.cuotaProblema, cuota.estado === EstadoCuota.PENDIENTE && styles.cuotaPendiente]}>
        <Texto variante="fila" style={color}>{dia} {mes}</Texto>
        <Texto variante="mut" style={[styles.chico, color ?? { color: colors.ink }]} numberOfLines={1}>{etiqueta(cuota.estado)}</Texto>
        <Texto variante="negrita" style={[styles.chico, color]} numberOfLines={1} adjustsFontSizeToFit>{formatImporte(cuota.importe)}</Texto>
      </View>
    </View>
  );
}

export default function PolizaDetailScreen({ route, navigation }: any) {
  const { polizaId } = route.params;
  const [endosoAbierto, setEndosoAbierto] = useState<string | null>(null);

  const { data: poliza, isLoading } = useQuery<any>({
    queryKey: ['poliza', polizaId],
    queryFn: () => api.get(`/polizas/${polizaId}`).then((r) => r.data),
  });
  const { data: endosos } = useQuery<any[]>({
    queryKey: ['endosos', polizaId],
    queryFn: () => api.get(`/polizas/${polizaId}/endosos`).then((r) => r.data),
  });
  const { data: cuotas } = useQuery<any[]>({
    queryKey: ['cuotas', polizaId],
    queryFn: () => api.get(`/cuotas?polizaId=${polizaId}`).then((r) => r.data),
  });

  const siniestros = useSiniestrosDePoliza(poliza);

  if (isLoading) return <LoadingState />;
  if (!poliza) return <ErrorState message="No se pudo cargar la póliza." />;

  const ordenCuotas = [...(cuotas ?? [])].sort((a, b) => a.fechaVencimiento.localeCompare(b.fechaVencimiento));
  const ordenEndosos = [...(endosos ?? [])].sort((a, b) => b.fechaEmision.localeCompare(a.fechaEmision));

  const abrirBien = () => navigation.push('BienDetail', { bienId: poliza.bien.id });
  const abrirAsegurado = () => navigation.push('AseguradoDetail', { aseguradoId: poliza.asegurado.id });

  return (
    <Pantalla>
      <Bloque>
        <Texto variante="titulo" adjustsFontSizeToFit numberOfLines={1}>{poliza.numeroPoliza}</Texto>
        <Texto style={styles.bajada}><Enlace onPress={abrirBien}>{descripcionBien(poliza.bien)}</Enlace>, de <Enlace onPress={abrirAsegurado}>{poliza.asegurado?.nombre}</Enlace></Texto>
        <Vigencia inicio={poliza.vigenciaInicio} fin={poliza.vigenciaFin} />
      </Bloque>

      <Banda final>
        <View style={styles.entre}><Texto variante="mut">Cuota vigente</Texto><EstadoTexto valor={poliza.estado} /></View>
        <Texto variante="cifra">{formatImporte(poliza.importeCuotaVigente)}</Texto>

        <Texto variante="subtitulo" style={styles.subtitulo}>Cuotas</Texto>
        {cuotas?.length === 0 && <Texto variante="mut">Sin cuotas registradas.</Texto>}
        <View style={styles.cuotas}>{ordenCuotas.map((c) => <CuotaCelda key={c.id} cuota={c} />)}</View>

        <Texto variante="subtitulo" style={styles.subtitulo}>Endosos</Texto>
        {endosos?.length === 0 && <Texto variante="mut">Sin endosos registrados.</Texto>}
        {ordenEndosos.map((e) => (
          <Pressable key={e.id} onPress={() => setEndosoAbierto(endosoAbierto === e.id ? null : e.id)} accessibilityRole="button"
            accessibilityState={{ expanded: endosoAbierto === e.id }} style={({ pressed }) => [styles.endoso, pressed && { opacity: 0.6 }]}>
            <View style={styles.renglon}>
            <View style={styles.crece}>
              <Texto variante="negrita">{etiqueta(e.tipoModificacion)}</Texto>
              <Texto variante="mut">{e.numeroEndoso}</Texto>
            </View>
            <View style={styles.derecha}>
              <Texto variante="negrita">{e.importeActualizado ? formatImporte(e.importeActualizado) : 'Sin cambio'}</Texto>
              <Texto variante="mut">{formatDate(e.fechaEmision)}</Texto>
            </View>
            </View>
            {endosoAbierto === e.id && (
              <>
              <Datos items={[
                ['Nueva cuota', e.importeActualizado !== null ? formatImporte(e.importeActualizado) : 'Sin cambio'],
                ['Nueva suma asegurada', e.sumaAseguradaActualizada !== null ? formatImporte(e.sumaAseguradaActualizada) : 'Sin cambio'],
                ['Bien', descripcionBien(poliza.bien), abrirBien],
              ]} />
              <DocumentosEndoso endosoId={e.id} />
              </>
            )}
          </Pressable>
        ))}

        <Texto variante="subtitulo" style={styles.subtitulo}>Siniestros</Texto>
        {siniestros?.length === 0 && <Texto variante="mut">Sin siniestros durante esta vigencia.</Texto>}
        {siniestros?.map((s) => (
          <Fila key={s.id} titulo={etiqueta(s.tipo)} detalle={formatDate(s.fechaOcurrencia)} derecha={<EstadoTexto valor={s.estado} />}
            onPress={() => navigation.push('SiniestroDetail', { siniestroId: s.id })} />
        ))}

        <Texto variante="subtitulo" style={styles.subtitulo}>Datos de la póliza</Texto>
        <Datos items={[
          ['Bien', descripcionBien(poliza.bien), abrirBien],
          ['Asegurado', poliza.asegurado?.nombre, abrirAsegurado],
          ['Compañía', poliza.compania?.nombre],
          ['Productor', poliza.productor?.nombre],
          ['Modalidad de pago', etiqueta(poliza.modalidadPago)],
          ['Refacturación', etiqueta(poliza.periodicidadRefacturacion)],
        ]} />
      </Banda>
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  bajada: { marginTop: 4, marginBottom: 26 },
  barra: { height: 12, backgroundColor: colors.barraVacia, marginTop: 14, marginBottom: 8 },
  avance: { height: '100%', backgroundColor: colors.ink },
  entre: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  subtitulo: { marginTop: 32, marginBottom: 14 },
  cuotas: { flexDirection: 'row', flexWrap: 'wrap', margin: -4 },
  celda: { width: '33.333%', padding: 4 },
  cuota: { borderRadius: 8, borderWidth: 1.5, borderColor: colors.suave, backgroundColor: colors.suave, paddingHorizontal: 11, paddingVertical: 10 },
  cuotaPendiente: { backgroundColor: colors.panel, borderColor: colors.ink },
  cuotaProblema: { backgroundColor: colors.alerta, borderColor: colors.alerta },
  chico: { fontSize: 14, lineHeight: 20 },
  renglon: { flexDirection: 'row', gap: 16 },
  endoso: { gap: 14, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.linea },
  crece: { flex: 1 },
  derecha: { alignItems: 'flex-end' },
});
