import React from 'react';
import AseguradoDetailScreen from '../screens/shared/AseguradoDetailScreen';
import BienDetailScreen from '../screens/shared/BienDetailScreen';
import PolizaDetailScreen from '../screens/shared/PolizaDetailScreen';
import ReclamoDetailScreen from '../screens/shared/ReclamoDetailScreen';
import SiniestroDetailScreen from '../screens/shared/SiniestroDetailScreen';

/** Detalles presentes en todas las pilas: un enlace abre el suyo encima y la flecha vuelve a donde se estaba */
export function pantallasDetalle(Stack: { Screen: React.ComponentType<any> }) {
  return (
    <>
      <Stack.Screen name="AseguradoDetail" component={AseguradoDetailScreen} />
      <Stack.Screen name="BienDetail" component={BienDetailScreen} />
      <Stack.Screen name="PolizaDetail" component={PolizaDetailScreen} />
      <Stack.Screen name="SiniestroDetail" component={SiniestroDetailScreen} />
      <Stack.Screen name="ReclamoDetail" component={ReclamoDetailScreen} />
    </>
  );
}
