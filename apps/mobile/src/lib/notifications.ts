import * as Device from 'expo-device';
import { isRunningInExpoGo } from 'expo';
import type * as NotificationsTipo from 'expo-notifications';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from './api';

/**
 * En Android, Expo Go no incluye las notificaciones push: con solo importar el módulo la app
 * se cierra. Ahí queda en null y la app funciona sin avisos push.
 */
const Notifications: typeof NotificationsTipo | null =
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Platform.OS === 'android' && isRunningInExpoGo() ? null : require('expo-notifications');

// Último token registrado desde este dispositivo, para darlo de baja al cerrar sesión
const PUSH_TOKEN_KEY = 'GESTION_PAS_PUSH_TOKEN';

/**
 * Configura cómo se muestran las notificaciones cuando la app está en primer plano.
 * Llamar una sola vez al inicio de la app.
 */
export function configureForegroundHandler() {
  Notifications?.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

/**
 * Pide permiso al usuario y registra el Expo Push Token en el backend.
 * Devuelve el token o null si el usuario denegó el permiso.
 */
export async function registerForPushNotifications(): Promise<string | null> {
  if (!Notifications) return null;

  // Las notificaciones push solo funcionan en dispositivo físico
  if (!Device.isDevice) {
    console.warn('[Notifications] Push notifications requieren un dispositivo físico.');
    return null;
  }

  // Verificar/solicitar permiso
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.warn('[Notifications] Permiso denegado por el usuario.');
    return null;
  }

  // Configuración de canal para Android
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Gestión PAS',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#adc6ff',
    });
  }

  // Obtener token de Expo
  const tokenData = await Notifications.getExpoPushTokenAsync();
  const token = tokenData.data;

  // Registrar en el backend
  try {
    await api.post('/notificaciones/device-token', { token });
    await AsyncStorage.setItem(PUSH_TOKEN_KEY, token);
  } catch (err) {
    console.warn('[Notifications] No se pudo registrar el token en el backend:', err);
  }

  return token;
}

/**
 * Da de baja en el backend el token de este dispositivo, para que deje de
 * recibir los avisos del usuario que cierra sesión. Debe llamarse mientras
 * el JWT todavía es válido. Si falla (p. ej. sin conexión), el token se
 * reasigna igual al próximo usuario que inicie sesión en el dispositivo.
 */
export async function unregisterPushNotifications(): Promise<void> {
  const token = await AsyncStorage.getItem(PUSH_TOKEN_KEY);
  if (!token) return;
  try {
    await api.delete('/notificaciones/device-token', { data: { token }, timeout: 5000 });
  } catch (err) {
    console.warn('[Notifications] No se pudo dar de baja el token en el backend:', err);
  }
  await AsyncStorage.removeItem(PUSH_TOKEN_KEY);
}

/**
 * Escucha notificaciones recibidas en foreground.
 * Devuelve una función de cleanup.
 */
export function addNotificationReceivedListener(
  handler: (notification: NotificationsTipo.Notification) => void,
): () => void {
  if (!Notifications) return () => {};
  const subscription = Notifications.addNotificationReceivedListener(handler);
  return () => subscription.remove();
}

/**
 * Escucha taps en notificaciones (foreground + background + killed).
 * Devuelve una función de cleanup.
 */
export function addNotificationResponseListener(
  handler: (response: NotificationsTipo.NotificationResponse) => void,
): () => void {
  if (!Notifications) return () => {};
  const subscription = Notifications.addNotificationResponseReceivedListener(handler);
  return () => subscription.remove();
}

/**
 * Extrae la ruta de navegación del payload de una notificación.
 * Convención: data.screen + data.id → e.g. { screen: 'SiniestroDetail', id: '42' }
 */
export function getNavigationTarget(
  response: NotificationsTipo.NotificationResponse,
): { screen: string; id?: string } | null {
  const data = response.notification.request.content.data as Record<string, string> | undefined;
  if (!data?.screen) return null;
  return { screen: data.screen, id: data.id };
}
