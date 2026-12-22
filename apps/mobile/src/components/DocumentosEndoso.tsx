import React, { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { EntidadDocumento } from '@gestion-pas/types';
import api from '../lib/api';
import { abrirDocumento, TIPO_LABEL, type Documento } from '../lib/documentos';
import Boton from './Boton';
import Texto from './Texto';

/** PDF adjuntos de un endoso. Se cargan desde la web, donde se registra el endoso. */
export default function DocumentosEndoso({ endosoId }: { endosoId: string }) {
  const [abriendo, setAbriendo] = useState<string | null>(null);
  const { data, isLoading } = useQuery<Documento[]>({
    queryKey: ['documentos', EntidadDocumento.ENDOSO, endosoId],
    queryFn: () => api.get('/documentos', { params: { entidad: EntidadDocumento.ENDOSO, entidadId: endosoId } }).then((r) => r.data),
  });
  const abrir = async (d: Documento) => {
    setAbriendo(d.id);
    await abrirDocumento(d.archivoUrl);
    setAbriendo(null);
  };

  if (!data?.length) {
    return <Texto variante="mut">{isLoading ? 'Cargando documentos…' : data ? 'Sin PDF adjunto.' : 'No se pudieron cargar los documentos.'}</Texto>;
  }
  return (
    <View style={{ gap: 14 }}>
      {data.map((d) => (
        <View key={d.id} style={{ gap: 8 }}>
          <Texto>{d.tramiteContexto || TIPO_LABEL[d.tipo]}</Texto>
          <Boton texto="Abrir documento" variante="secundario" cargando={abriendo === d.id} onPress={() => abrir(d)} />
        </View>
      ))}
    </View>
  );
}
