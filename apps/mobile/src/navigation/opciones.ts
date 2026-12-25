import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { colors, fuente } from '../theme/tokens';

export const opcionesPila: NativeStackNavigationOptions = {
  title: '',
  headerStyle: { backgroundColor: colors.fondo },
  headerTintColor: colors.ink,
  headerShadowVisible: false,
  headerBackTitleStyle: { fontFamily: fuente.negrita, fontSize: 16 },
  contentStyle: { backgroundColor: colors.fondo },
};

export const listaPrincipal = (title: string): NativeStackNavigationOptions => ({ title, headerShown: false });
