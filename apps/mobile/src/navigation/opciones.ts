import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { colors, fuente } from '../theme/tokens';

/** Encabezado de las pantallas internas: solo la flecha para volver, el título va en la pantalla */
export const opcionesPila: NativeStackNavigationOptions = {
  title: '',
  headerStyle: { backgroundColor: colors.fondo },
  headerTintColor: colors.ink,
  headerShadowVisible: false,
  headerBackTitleStyle: { fontFamily: fuente.negrita, fontSize: 16 },
  contentStyle: { backgroundColor: colors.fondo },
};

/** Las listas principales muestran su propio título y no llevan encabezado */
export const listaPrincipal = (title: string): NativeStackNavigationOptions => ({ title, headerShown: false });
