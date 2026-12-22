import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import PolizasScreen from '../../screens/shared/PolizasScreen';
import NuevaPolizaScreen from '../../screens/shared/NuevaPolizaScreen';
import { pantallasDetalle } from '../detalles';
import { listaPrincipal, opcionesPila } from '../opciones';

const Stack = createNativeStackNavigator();

export function PolizasStack() {
  return (
    <Stack.Navigator screenOptions={opcionesPila}>
      <Stack.Screen name="PolizasList" component={PolizasScreen} options={listaPrincipal('Pólizas')} />
      {pantallasDetalle(Stack)}
      <Stack.Screen name="NuevaPoliza" component={NuevaPolizaScreen} />
    </Stack.Navigator>
  );
}
