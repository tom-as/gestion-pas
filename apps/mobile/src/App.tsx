import React, { useEffect } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts, RedHatDisplay_500Medium, RedHatDisplay_700Bold, RedHatDisplay_900Black } from '@expo-google-fonts/red-hat-display';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { queryClient } from './lib/queryClient';
import { asyncStoragePersister } from './lib/persistence';
import { AuthProvider } from './context/AuthContext';
import RootNavigator from './navigation/RootNavigator';
import { colors } from './theme/tokens';
import OfflineBanner from './components/OfflineBanner';
import {
  configureForegroundHandler,
  addNotificationResponseListener,
  getNavigationTarget,
} from './lib/notifications';
import { irADetalle } from './lib/secciones';

configureForegroundHandler();

export default function App() {
  const [fuentesListas, errorFuentes] = useFonts({ RedHatDisplay_500Medium, RedHatDisplay_700Bold, RedHatDisplay_900Black });

  useEffect(() => {
    const cleanup = addNotificationResponseListener((response) => {
      const target = getNavigationTarget(response);
      if (target) irADetalle(target.screen, target.id);
    });
    return cleanup;
  }, []);

  // si no cargan las fuentes usa la del sistema
  if (!fuentesListas && !errorFuentes) return <View style={{ flex: 1, backgroundColor: colors.fondo }} />;

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: asyncStoragePersister,
        // un dia
        maxAge: 24 * 60 * 60 * 1000,
        hydrateOptions: {},
      }}
    >
      <AuthProvider>
        <View style={{ flex: 1, backgroundColor: colors.fondo }}>
          <StatusBar style="dark" />
          <OfflineBanner />
          <RootNavigator />
        </View>
      </AuthProvider>
    </PersistQueryClientProvider>
  );
}
