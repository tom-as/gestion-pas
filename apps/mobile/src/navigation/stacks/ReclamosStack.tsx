import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import ReclamosScreen from '../../screens/shared/ReclamosScreen';
import NuevoReclamoScreen from '../../screens/shared/NuevoReclamoScreen';
import { pantallasDetalle } from '../detalles';
import { listaPrincipal, opcionesPila } from '../opciones';

const Stack = createNativeStackNavigator();

export function ReclamosStack() {
  return (
    <Stack.Navigator screenOptions={opcionesPila}>
      <Stack.Screen name="ReclamosList" component={ReclamosScreen} options={listaPrincipal('Reclamos')} />
      {pantallasDetalle(Stack)}
      <Stack.Screen name="NuevoReclamo" component={NuevoReclamoScreen} />
    </Stack.Navigator>
  );
}
