import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';

// guarda los datos en el celular para verlos sin conexion
export const asyncStoragePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'GESTION_PAS_QUERY_CACHE',
  serialize: JSON.stringify,
  deserialize: JSON.parse,
});
