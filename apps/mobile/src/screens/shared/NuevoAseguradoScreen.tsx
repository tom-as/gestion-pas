import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../lib/api';
import { mensajeError } from '../../lib/errores';
import { useCartera } from '../../hooks/useCartera';
import { CampoFecha, CampoSelector, CampoTexto } from '../../components/CamposControlados';
import { hoyISO } from '../../lib/fechas';
import { esFechaValida } from '../../components/Formulario';
import LoadingState from '../../components/LoadingState';
import PantallaFormulario from '../../components/PantallaFormulario';

const schema = z.object({
  nombre: z.string().min(1, 'Requerido'),
  dniCuil: z.string().min(7, 'Mínimo 7 caracteres').max(20, 'Máximo 20 caracteres'),
  email: z.string().email('Email inválido').optional().or(z.literal('')),
  telefono: z.string().optional(),
  direccion: z.string().optional(),
  codigoPostal: z.string().optional(),
  fechaNacimiento: z.string().optional().refine((f) => !f || esFechaValida(f), 'Fecha inválida')
    .refine((f) => !f || f <= hoyISO(), 'No puede ser una fecha futura'),
  productorId: z.string().min(1, 'Requerido'),
});
type FormData = z.infer<typeof schema>;

export default function NuevoAseguradoScreen({ navigation }: any) {
  const qc = useQueryClient();
  const { cargando, esOrganizador, productores, productorFijo } = useCartera();
  const [error, setError] = useState<string | null>(null);

  const { control, handleSubmit, setValue } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { nombre: '', dniCuil: '', productorId: '' },
  });

  useEffect(() => { if (productorFijo) setValue('productorId', productorFijo); }, [productorFijo, setValue]);

  const alta = useMutation({
    mutationFn: (data: FormData) => api.post('/asegurados', data),
    onMutate: () => setError(null),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['asegurados'] }); navigation.goBack(); },
    onError: (err) => setError(mensajeError(err, 'Error al crear el asegurado.')),
  });

  if (cargando) return <LoadingState />;

  return (
    <PantallaFormulario titulo="Nuevo asegurado" boton="Crear asegurado" error={error} enviando={alta.isPending} onEnviar={handleSubmit((d) => alta.mutate(d))}>
      <CampoTexto control={control} name="nombre" label="Nombre completo *" autoCapitalize="words" maxLength={200} />
      <CampoTexto control={control} name="dniCuil" label="DNI / CUIL *" keyboardType="numbers-and-punctuation" placeholder="20-12345678-3" maxLength={20} />
      <CampoTexto control={control} name="email" label="Email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={200} />
      <CampoTexto control={control} name="telefono" label="Teléfono" keyboardType="phone-pad" maxLength={30} />
      <CampoTexto control={control} name="direccion" label="Dirección" maxLength={300} />
      <CampoTexto control={control} name="codigoPostal" label="Código postal" maxLength={10} />
      <CampoFecha control={control} name="fechaNacimiento" label="Fecha de nacimiento" />
      {esOrganizador && <CampoSelector control={control} name="productorId" label="Productor *" titulo="Productor" opciones={productores} />}
    </PantallaFormulario>
  );
}
