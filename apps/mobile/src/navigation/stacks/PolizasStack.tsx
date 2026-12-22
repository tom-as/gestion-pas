import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import PolizasScreen from '../../screens/shared/PolizasScreen';
import PolizaDetailScreen from '../../screens/shared/PolizaDetailScreen';
import NuevaPolizaScreen from '../../screens/shared/NuevaPolizaScreen';
import { listaPrincipal, opcionesPila } from '../opciones';

const Stack = createNativeStackNavigator();

export function PolizasStack() {
  return (
    <Stack.Navigator screenOptions={opcionesPila}>
      <Stack.Screen name="PolizasList" component={PolizasScreen} options={listaPrincipal('Pólizas')} />
      <Stack.Screen name="PolizaDetail" component={PolizaDetailScreen} />
      <Stack.Screen name="NuevaPoliza" component={NuevaPolizaScreen} />
    </Stack.Navigator>
  );
}
