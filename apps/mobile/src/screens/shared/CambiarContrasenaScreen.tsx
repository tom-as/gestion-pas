import React, { useState } from 'react';
import { Alert } from 'react-native';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import api from '../../lib/api';
import { mensajeError } from '../../lib/errores';
import { CampoTexto } from '../../components/CamposControlados';
import PantallaFormulario from '../../components/PantallaFormulario';

const schema = z.object({
  actual: z.string().min(1, 'Requerido'),
  nueva: z.string().min(6, 'Mínimo 6 caracteres').max(72, 'Máximo 72 caracteres'),
  repetida: z.string(),
}).refine((d) => d.nueva === d.repetida, { path: ['repetida'], message: 'No coincide con la nueva' });
type FormData = z.infer<typeof schema>;

export default function CambiarContrasenaScreen({ navigation }: any) {
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit } = useForm<FormData>({ resolver: zodResolver(schema), defaultValues: { actual: '', nueva: '', repetida: '' } });

  const cambio = useMutation({
    mutationFn: ({ actual, nueva }: FormData) => api.patch('/auth/password', { actual, nueva }),
    onMutate: () => setError(null),
    onSuccess: () => {
      Alert.alert('Contraseña cambiada', 'Usala la próxima vez que inicies sesión.');
      navigation.goBack();
    },
    onError: (err) => setError(mensajeError(err, 'No se pudo cambiar la contraseña.')),
  });

  const oculto = { secureTextEntry: true, autoCapitalize: 'none', autoCorrect: false } as const;
  return (
    <PantallaFormulario titulo="Cambiar contraseña" boton="Cambiar contraseña" error={error} enviando={cambio.isPending} onEnviar={handleSubmit((d) => cambio.mutate(d))}>
      <CampoTexto control={control} name="actual" label="Contraseña actual *" {...oculto} autoComplete="current-password" textContentType="password" />
      <CampoTexto control={control} name="nueva" label="Contraseña nueva *" {...oculto} autoComplete="new-password" textContentType="newPassword" />
      <CampoTexto control={control} name="repetida" label="Repetir la nueva *" {...oculto} autoComplete="new-password" textContentType="newPassword" />
    </PantallaFormulario>
  );
}
