import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Boton from '../../components/Boton';
import { Aviso, Campo, Entrada } from '../../components/Formulario';
import Texto from '../../components/Texto';
import { colors } from '../../theme/tokens';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../../hooks/useAuth';

const schema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'Mínimo 6 caracteres'),
});

type FormData = z.infer<typeof schema>;

export default function LoginScreen() {
  const { login } = useAuth();
  const insets = useSafeAreaInsets();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });

  const onSubmit = async (data: FormData) => {
    setServerError(null);
    try {
      await login(data.email, data.password);
      // RootNavigator reacts to auth state — no manual navigate needed
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      if (err?.response?.status === 401) {
        setServerError('Credenciales inválidas o cuenta inactiva.');
      } else {
        setServerError(msg ?? 'Error al conectar con el servidor.');
      }
    }
  };

  return (
    <View style={styles.raiz}>
      <KeyboardAvoidingView style={styles.raiz} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
          <View style={[styles.marca, { paddingTop: insets.top + 48 }]}>
            <Texto variante="titulo" style={styles.marcaTexto}>Gestión{'\n'}PAS</Texto>
          </View>

          <View style={[styles.formulario, { paddingBottom: insets.bottom + 32 }]}>
            <Texto variante="titulo" style={styles.titulo}>Iniciar sesión</Texto>

            <Campo label="Email" error={errors.email?.message}>
              <Controller control={control} name="email" render={({ field }) => (
                <Entrada accessibilityLabel="Email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="username"
                  conError={!!errors.email} onBlur={field.onBlur} onChangeText={field.onChange} value={field.value} />
              )} />
            </Campo>

            <Campo label="Contraseña" error={errors.password?.message}>
              <View>
                <Controller control={control} name="password" render={({ field }) => (
                  <Entrada accessibilityLabel="Contraseña" secureTextEntry={!showPassword} autoCapitalize="none" autoComplete="current-password" textContentType="password"
                    style={styles.contrasena} conError={!!errors.password} onBlur={field.onBlur} onChangeText={field.onChange} value={field.value}
                    onSubmitEditing={handleSubmit(onSubmit)} returnKeyType="go" />
                )} />
                <Pressable style={styles.mostrar} onPress={() => setShowPassword((v) => !v)} accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
                  <Texto variante="negrita" style={styles.mostrarTexto}>{showPassword ? 'Ocultar' : 'Mostrar'}</Texto>
                </Pressable>
              </View>
            </Campo>

            {serverError && <Aviso>{serverError}</Aviso>}
            <Boton texto="Ingresar" onPress={handleSubmit(onSubmit)} cargando={isSubmitting} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  raiz: { flex: 1, backgroundColor: colors.fondo },
  contenido: { flexGrow: 1 },
  marca: { paddingHorizontal: 24, paddingBottom: 32, minHeight: 260, justifyContent: 'flex-end' },
  marcaTexto: { fontSize: 60, lineHeight: 58, letterSpacing: -2 },
  formulario: { flexGrow: 1, backgroundColor: colors.panel, paddingHorizontal: 24, paddingTop: 36 },
  titulo: { fontSize: 32, lineHeight: 38, marginBottom: 24 },
  contrasena: { paddingRight: 96 },
  mostrar: { position: 'absolute', right: 0, top: 0, bottom: 0, justifyContent: 'center', paddingHorizontal: 16 },
  mostrarTexto: { fontSize: 15 },
});
