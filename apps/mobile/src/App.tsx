import React, { useEffect } from 'react';
import { View } from 'react-native';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { queryClient } from './lib/queryClient';
import { asyncStoragePersister } from './lib/persistence';
import { AuthProvider } from './context/AuthContext';
import RootNavigator from './navigation/RootNavigator';
import OfflineBanner from './components/OfflineBanner';
import {
  configureForegroundHandler,
  addNotificationResponseListener,
  getNavigationTarget,
} from './lib/notifications';
import { navigationRef } from './lib/navigationRef';

// Configurar cómo se muestran las notificaciones en foreground
configureForegroundHandler();

export default function App() {
  // Listener global para taps en notificaciones → navegación
  useEffect(() => {
    const cleanup = addNotificationResponseListener((response) => {
      const target = getNavigationTarget(response);
      if (!target || !navigationRef.isReady()) return;

      switch (target.screen) {
        case 'SiniestroDetail':
          navigationRef.navigate('Siniestros' as never);
          break;
        case 'ReclamoDetail':
          navigationRef.navigate('Reclamos' as never);
          break;
        case 'PolizaDetail':
          navigationRef.navigate('Polizas' as never);
          break;
        default:
          break;
      }
    });
    return cleanup;
  }, []);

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
        <View style={{ flex: 1 }}>
          <OfflineBanner />
          <RootNavigator />
        </View>
      </AuthProvider>
    </PersistQueryClientProvider>
  );
}
