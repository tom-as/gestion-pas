import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';

/**
 * Persister que guarda el cache de React Query en AsyncStorage.
 * Al abrir la app sin conexión, los datos se rehidratan desde disco.
 */
export const asyncStoragePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'GESTION_PAS_QUERY_CACHE',
  // Serializar/deserializar con JSON nativo
  serialize: JSON.stringify,
  deserialize: JSON.parse,
});
