import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { TipoSiniestro } from '@gestion-pas/types';
import api from '../../lib/api';
import { mensajeError } from '../../lib/errores';
import { descripcionBien, etiqueta } from '../../lib/etiquetas';
import { useBienes, useCartera } from '../../hooks/useCartera';
import { CampoChips, CampoFecha, CampoSelector, CampoTexto } from '../../components/CamposControlados';
import { hoyISO } from '../../lib/fechas';
import { esFechaValida } from '../../components/Formulario';
import LoadingState from '../../components/LoadingState';
import PantallaFormulario from '../../components/PantallaFormulario';

const schema = z.object({
  tipo: z.nativeEnum(TipoSiniestro),
  fechaOcurrencia: z.string().min(1, 'Requerido').refine(esFechaValida, 'Fecha inválida').refine((f) => f <= hoyISO(), 'No puede ser una fecha futura'),
  horaOcurrencia: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora inválida, por ejemplo 14:30').optional().or(z.literal('')),
  lugarOcurrencia: z.string().optional(),
  relato: z.string().optional(),
  datosTerceros: z.string().optional(),
  numeroDenunciaCompania: z.string().optional(),
  aseguradoId: z.string().min(1, 'Requerido'),
  bienId: z.string().min(1, 'Requerido'),
  productorId: z.string().min(1, 'Requerido'),
  companiaId: z.string().min(1, 'Requerido'),
});
type FormData = z.infer<typeof schema>;

const TIPOS = Object.values(TipoSiniestro).map((t) => ({ id: t, texto: etiqueta(t) }));

export default function NuevoSiniestroScreen({ navigation }: any) {
  const qc = useQueryClient();
  const { cargando, esAsegurado, esOrganizador, asegurados, productores, companias, aseguradoFijo, productorFijo, productorDe } = useCartera();
  const [error, setError] = useState<string | null>(null);

  const { control, handleSubmit, setValue, watch } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { tipo: TipoSiniestro.COLISION, fechaOcurrencia: '', aseguradoId: '', bienId: '', productorId: '', companiaId: '' },
  });
  const aseguradoId = watch('aseguradoId');
  const { data: bienes } = useBienes(aseguradoId);

  useEffect(() => {
    if (aseguradoFijo) setValue('aseguradoId', aseguradoFijo);
    if (productorFijo) setValue('productorId', productorFijo);
  }, [aseguradoFijo, productorFijo, setValue]);

  const alta = useMutation({
    mutationFn: (data: FormData) => api.post('/siniestros', data),
    onMutate: () => setError(null),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['siniestros'] }); navigation.goBack(); },
    onError: (err) => setError(mensajeError(err, 'Error al crear el siniestro.')),
  });

  function elegirAsegurado(id: string) {
    setValue('bienId', '');
    const productor = productorDe(id);
    if (esOrganizador && productor) setValue('productorId', productor);
  }

  if (cargando) return <LoadingState />;

  return (
    <PantallaFormulario titulo="Nuevo siniestro" boton="Registrar siniestro" error={error} enviando={alta.isPending} onEnviar={handleSubmit((d) => alta.mutate(d))}>
      <CampoChips control={control} name="tipo" label="Tipo *" opciones={TIPOS} />
      {!esAsegurado && <CampoSelector control={control} name="aseguradoId" label="Asegurado *" titulo="Asegurado" opciones={asegurados} alElegir={elegirAsegurado} />}
      {!!aseguradoId && (
        <CampoSelector control={control} name="bienId" label="Bien asegurado *" titulo="Bien asegurado" vacio="No hay bienes cargados."
          opciones={(bienes ?? []).map((b) => ({ id: b.id, texto: descripcionBien(b) }))} />
      )}
      {esOrganizador && <CampoSelector control={control} name="productorId" label="Productor *" titulo="Productor" opciones={productores} />}
      <CampoSelector control={control} name="companiaId" label="Compañía *" titulo="Compañía" opciones={companias} />
      <CampoFecha control={control} name="fechaOcurrencia" label="Fecha de ocurrencia *" />
      <CampoTexto control={control} name="horaOcurrencia" label="Hora" placeholder="14:30" keyboardType="numbers-and-punctuation" maxLength={5} />
      <CampoTexto control={control} name="lugarOcurrencia" label="Lugar" maxLength={500} />
      <CampoTexto control={control} name="relato" label="Relato" multiline placeholder="Contá cómo ocurrió" />
      <CampoTexto control={control} name="datosTerceros" label="Datos de terceros" multiline placeholder="Otro conductor, testigos" />
      <CampoTexto control={control} name="numeroDenunciaCompania" label="Número de denuncia en la compañía" autoCapitalize="characters" autoCorrect={false} maxLength={100} />
    </PantallaFormulario>
  );
}
