import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import SiniestrosScreen from '../../screens/shared/SiniestrosScreen';
import SiniestroDetailScreen from '../../screens/shared/SiniestroDetailScreen';
import NuevoSiniestroScreen from '../../screens/shared/NuevoSiniestroScreen';
import { listaPrincipal, opcionesPila } from '../opciones';

const Stack = createNativeStackNavigator();

export function SiniestrosStack() {
  return (
    <Stack.Navigator screenOptions={opcionesPila}>
      <Stack.Screen name="SiniestrosList" component={SiniestrosScreen} options={listaPrincipal('Siniestros')} />
      <Stack.Screen name="SiniestroDetail" component={SiniestroDetailScreen} />
      <Stack.Screen name="NuevoSiniestro" component={NuevoSiniestroScreen} />
    </Stack.Navigator>
  );
}
