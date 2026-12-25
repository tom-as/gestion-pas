import { useEffect, useState } from 'react';
import * as Network from 'expo-network';

// revisa la conexion cada 5 segundos
export function useNetworkStatus() {
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function check() {
      try {
        const state = await Network.getNetworkStateAsync();
        if (mounted) {
          setIsOnline(state.isConnected === true && state.isInternetReachable !== false);
        }
      } catch {
        if (mounted) setIsOnline(false);
      }
    }

    check();
    const interval = setInterval(check, 5_000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  return { isOnline };
}
