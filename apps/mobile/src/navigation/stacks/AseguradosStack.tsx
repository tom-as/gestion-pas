import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import AseguradosScreen from '../../screens/shared/AseguradosScreen';
import AseguradoDetailScreen from '../../screens/shared/AseguradoDetailScreen';
import NuevoAseguradoScreen from '../../screens/shared/NuevoAseguradoScreen';
import { listaPrincipal, opcionesPila } from '../opciones';

const Stack = createNativeStackNavigator();

export function AseguradosStack() {
  return (
    <Stack.Navigator screenOptions={opcionesPila}>
      <Stack.Screen name="AseguradosList" component={AseguradosScreen} options={listaPrincipal('Asegurados')} />
      <Stack.Screen name="AseguradoDetail" component={AseguradoDetailScreen} />
      <Stack.Screen name="NuevoAsegurado" component={NuevoAseguradoScreen} />
    </Stack.Navigator>
  );
}
