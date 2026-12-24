import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { EstadoPoliza, PeriodicidadRefacturacion } from '@gestion-pas/types';
import api from '../../lib/api';
import { mensajeError } from '../../lib/errores';
import { descripcionBien, etiqueta } from '../../lib/etiquetas';
import { aNumero } from '../../lib/format';
import { useBienes, useCartera } from '../../hooks/useCartera';
import { CampoChips, CampoFecha, CampoSelector, CampoTexto } from '../../components/CamposControlados';
import { esFechaValida } from '../../components/Formulario';
import LoadingState from '../../components/LoadingState';
import PantallaFormulario from '../../components/PantallaFormulario';

const fecha = z.string().min(1, 'Requerido').refine(esFechaValida, 'Fecha inválida');
const schema = z.object({
  numeroPoliza: z.string().min(1, 'Requerido'),
  vigenciaInicio: fecha,
  vigenciaFin: fecha,
  importeCuotaVigente: z.string().min(1, 'Requerido').refine((t) => aNumero(t) !== null, 'Importe inválido')
    .refine((t) => (aNumero(t) ?? 0) <= 999_999_999_999.99, 'Importe demasiado grande'),
  modalidadPago: z.string().optional(),
  estado: z.nativeEnum(EstadoPoliza),
  periodicidadRefacturacion: z.nativeEnum(PeriodicidadRefacturacion).optional().or(z.literal('')),
  aseguradoId: z.string().min(1, 'Requerido'),
  bienId: z.string().min(1, 'Requerido'),
  productorId: z.string().min(1, 'Requerido'),
  companiaId: z.string().min(1, 'Requerido'),
});
type FormData = z.infer<typeof schema>;

const opciones = (valores: string[]) => valores.map((v) => ({ id: v, texto: etiqueta(v) }));

export default function NuevaPolizaScreen({ navigation }: any) {
  const qc = useQueryClient();
  const { cargando, esOrganizador, asegurados, productores, companias, productorFijo, productorDe } = useCartera();
  const [error, setError] = useState<string | null>(null);

  const { control, handleSubmit, setValue, watch } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      estado: EstadoPoliza.ACTIVA, numeroPoliza: '', vigenciaInicio: '', vigenciaFin: '', importeCuotaVigente: '',
      aseguradoId: '', bienId: '', productorId: '', companiaId: '',
    },
  });
  const aseguradoId = watch('aseguradoId');
  const { data: bienes } = useBienes(aseguradoId);

  useEffect(() => { if (productorFijo) setValue('productorId', productorFijo); }, [productorFijo, setValue]);

  const alta = useMutation({
    mutationFn: (data: FormData) => api.post('/polizas', { ...data, importeCuotaVigente: aNumero(data.importeCuotaVigente) }),
    onMutate: () => setError(null),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['polizas'] }); navigation.goBack(); },
    onError: (err) => setError(mensajeError(err, 'Error al crear la póliza.')),
  });

  function elegirAsegurado(id: string) {
    setValue('bienId', '');
    const productor = productorDe(id);
    if (esOrganizador && productor) setValue('productorId', productor);
  }

  if (cargando) return <LoadingState />;

  return (
    <PantallaFormulario titulo="Nueva póliza" boton="Crear póliza" error={error} enviando={alta.isPending} onEnviar={handleSubmit((d) => alta.mutate(d))}>
      <CampoTexto control={control} name="numeroPoliza" label="Número de póliza *" autoCapitalize="characters" autoCorrect={false} maxLength={100} />
      <CampoSelector control={control} name="aseguradoId" label="Asegurado *" titulo="Asegurado" opciones={asegurados} alElegir={elegirAsegurado} />
      {!!aseguradoId && (
        <CampoSelector control={control} name="bienId" label="Bien asegurado *" titulo="Bien asegurado" vacio="Este asegurado no tiene bienes cargados."
          opciones={(bienes ?? []).map((b) => ({ id: b.id, texto: descripcionBien(b) }))} />
      )}
      {esOrganizador && <CampoSelector control={control} name="productorId" label="Productor *" titulo="Productor" opciones={productores} />}
      <CampoSelector control={control} name="companiaId" label="Compañía *" titulo="Compañía" opciones={companias} />
      <CampoFecha control={control} name="vigenciaInicio" label="Inicio de vigencia *" />
      <CampoFecha control={control} name="vigenciaFin" label="Fin de vigencia *" />
      <CampoTexto control={control} name="importeCuotaVigente" label="Importe de la cuota *" keyboardType="decimal-pad" />
      <CampoTexto control={control} name="modalidadPago" label="Modalidad de pago" placeholder="Débito automático, efectivo" maxLength={100} />
      <CampoSelector control={control} name="periodicidadRefacturacion" label="Periodicidad de refacturación" titulo="Periodicidad de refacturación"
        opciones={opciones(Object.values(PeriodicidadRefacturacion))} opcional />
      <CampoChips control={control} name="estado" label="Estado *" opciones={opciones(Object.values(EstadoPoliza))} />
    </PantallaFormulario>
  );
}
