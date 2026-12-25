import * as Device from 'expo-device';
import { isRunningInExpoGo } from 'expo';
import type * as NotificationsTipo from 'expo-notifications';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from './api';

// en Expo Go de android no hay push y la app se cerraba, por eso el null
const Notifications: typeof NotificationsTipo | null =
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Platform.OS === 'android' && isRunningInExpoGo() ? null : require('expo-notifications');

const PUSH_TOKEN_KEY = 'GESTION_PAS_PUSH_TOKEN';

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

export async function registerForPushNotifications(): Promise<string | null> {
  if (!Notifications) return null;

  // en el emulador no anda
  if (!Device.isDevice) {
    console.warn('[Notifications] Push notifications requieren un dispositivo físico.');
    return null;
  }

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

  // android pide un canal
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Gestión PAS',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#adc6ff',
    });
  }

  const tokenData = await Notifications.getExpoPushTokenAsync();
  const token = tokenData.data;

  try {
    await api.post('/notificaciones/device-token', { token });
    await AsyncStorage.setItem(PUSH_TOKEN_KEY, token);
  } catch (err) {
    console.warn('[Notifications] No se pudo registrar el token en el backend:', err);
  }

  return token;
}

// al cerrar sesion se borra el token asi no le llegan avisos de otro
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

export function addNotificationReceivedListener(
  handler: (notification: NotificationsTipo.Notification) => void,
): () => void {
  if (!Notifications) return () => {};
  const subscription = Notifications.addNotificationReceivedListener(handler);
  return () => subscription.remove();
}

export function addNotificationResponseListener(
  handler: (response: NotificationsTipo.NotificationResponse) => void,
): () => void {
  if (!Notifications) return () => {};
  const subscription = Notifications.addNotificationResponseReceivedListener(handler);
  return () => subscription.remove();
}

// saca la pantalla y el id del aviso
export function getNavigationTarget(
  response: NotificationsTipo.NotificationResponse,
): { screen: string; id?: string } | null {
  const data = response.notification.request.content.data as Record<string, string> | undefined;
  if (!data?.screen) return null;
  return { screen: data.screen, id: data.id };
}
