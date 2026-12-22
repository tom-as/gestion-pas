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
import { irASeccion } from './lib/secciones';

// Configurar cómo se muestran las notificaciones en foreground
configureForegroundHandler();

export default function App() {
  const [fuentesListas, errorFuentes] = useFonts({ RedHatDisplay_500Medium, RedHatDisplay_700Bold, RedHatDisplay_900Black });

  // Listener global para taps en notificaciones → navegación
  useEffect(() => {
    const cleanup = addNotificationResponseListener((response) => {
      const target = getNavigationTarget(response);
      if (target?.screen === 'SiniestroDetail') irASeccion('siniestros');
      else if (target?.screen === 'ReclamoDetail') irASeccion('reclamos');
      else if (target?.screen === 'PolizaDetail') irASeccion('polizas');
    });
    return cleanup;
  }, []);

  // Si las fuentes no se pudieran cargar, la app sigue con la del sistema
  if (!fuentesListas && !errorFuentes) return <View style={{ flex: 1, backgroundColor: colors.fondo }} />;

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: asyncStoragePersister,
        // Cache válido por 24 horas en disco
        maxAge: 24 * 60 * 60 * 1000,
        // No descartar el cache al restaurar aunque los datos sean "stale"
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
