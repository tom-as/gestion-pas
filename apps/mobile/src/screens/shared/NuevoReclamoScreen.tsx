import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { TipoReclamo } from '@gestion-pas/types';
import api from '../../lib/api';
import { mensajeError } from '../../lib/errores';
import { etiqueta } from '../../lib/etiquetas';
import { hoyISO } from '../../lib/fechas';
import { useCartera } from '../../hooks/useCartera';
import { CampoChips, CampoFecha, CampoSelector, CampoTexto } from '../../components/CamposControlados';
import { esFechaValida } from '../../components/Formulario';
import LoadingState from '../../components/LoadingState';
import PantallaFormulario from '../../components/PantallaFormulario';

const schema = z.object({
  tipo: z.nativeEnum(TipoReclamo),
  descripcion: z.string().optional(),
  fechaApertura: z.string().min(1, 'Requerido').refine(esFechaValida, 'Fecha inválida').refine((f) => f <= hoyISO(), 'No puede ser una fecha futura'),
  aseguradoId: z.string().min(1, 'Requerido'),
  productorId: z.string().min(1, 'Requerido'),
  companiaId: z.string().optional(),
});
type FormData = z.infer<typeof schema>;

const TIPOS = Object.values(TipoReclamo).map((t) => ({ id: t, texto: etiqueta(t) }));

export default function NuevoReclamoScreen({ navigation }: any) {
  const qc = useQueryClient();
  const { cargando, esAsegurado, esOrganizador, asegurados, productores, companias, aseguradoFijo, productorFijo, productorDe } = useCartera();
  const [error, setError] = useState<string | null>(null);

  const { control, handleSubmit, setValue } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { tipo: TipoReclamo.ADMINISTRATIVO, fechaApertura: hoyISO(), aseguradoId: '', productorId: '', companiaId: '' },
  });

  useEffect(() => {
    if (aseguradoFijo) setValue('aseguradoId', aseguradoFijo);
    if (productorFijo) setValue('productorId', productorFijo);
  }, [aseguradoFijo, productorFijo, setValue]);

  const alta = useMutation({
    mutationFn: (data: FormData) => api.post('/reclamos', data),
    onMutate: () => setError(null),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['reclamos'] }); navigation.goBack(); },
    onError: (err) => setError(mensajeError(err, 'Error al crear el reclamo.')),
  });

  function elegirAsegurado(id: string) {
    const productor = productorDe(id);
    if (esOrganizador && productor) setValue('productorId', productor);
  }

  if (cargando) return <LoadingState />;

  return (
    <PantallaFormulario titulo="Nuevo reclamo" boton="Registrar reclamo" error={error} enviando={alta.isPending} onEnviar={handleSubmit((d) => alta.mutate(d))}>
      <CampoChips control={control} name="tipo" label="Tipo *" opciones={TIPOS} />
      {!esAsegurado && <CampoSelector control={control} name="aseguradoId" label="Asegurado *" titulo="Asegurado" opciones={asegurados} alElegir={elegirAsegurado} />}
      {esOrganizador && <CampoSelector control={control} name="productorId" label="Productor *" titulo="Productor" opciones={productores} />}
      <CampoSelector control={control} name="companiaId" label="Compañía" titulo="Compañía" opciones={companias} opcional />
      <CampoFecha control={control} name="fechaApertura" label="Fecha de apertura *" />
      <CampoTexto control={control} name="descripcion" label="Descripción" multiline placeholder="Contá qué pasó" />
    </PantallaFormulario>
  );
}
