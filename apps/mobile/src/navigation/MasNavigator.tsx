import React from 'react';
import { StyleSheet, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { UserRole } from '@gestion-pas/types';
import { ProductoresScreen, CompaniasScreen } from '../screens/organizador/ProductoresCompaniasScreens';
import { ReportesScreen } from '../screens/organizador/ReportesScreen';
import ReclamosScreen from '../screens/shared/ReclamosScreen';
import NuevoReclamoScreen from '../screens/shared/NuevoReclamoScreen';
import CambiarContrasenaScreen from '../screens/shared/CambiarContrasenaScreen';
import Boton from '../components/Boton';
import { Fila } from '../components/Lista';
import Pantalla, { Bloque } from '../components/Pantalla';
import Texto from '../components/Texto';
import { useAuth } from '../hooks/useAuth';
import { colors } from '../theme/tokens';
import { pantallasDetalle } from './detalles';
import { listaPrincipal, opcionesPila } from './opciones';

const Stack = createNativeStackNavigator();

function MasMenu({ navigation }: any) {
  const { user, logout } = useAuth();

  const esAsegurado = user?.perfil === UserRole.ASEGURADO;
  const items: { texto: string; pantalla: string; params?: object }[] = esAsegurado ? [
    { texto: 'Mis datos', pantalla: 'AseguradoDetail', params: { aseguradoId: user?.aseguradoId } },
  ] : [
    ...(user?.perfil === UserRole.ORGANIZADOR
      ? [{ texto: 'Productores', pantalla: 'Productores' }, { texto: 'Compañías', pantalla: 'Companias' }]
      : []),
    { texto: 'Reclamos', pantalla: 'ReclamosList' },
    { texto: 'Reportes', pantalla: 'Reportes' },
  ];

  return (
    <Pantalla>
      <Bloque style={styles.bloque}>
        <Texto variante="titulo" style={styles.titulo}>Más</Texto>
        {[...items, { texto: 'Cambiar contraseña', pantalla: 'CambiarContrasena', params: undefined }].map((i) => (
          <Fila key={i.pantalla} titulo={i.texto} onPress={() => navigation.navigate(i.pantalla, i.params)}
            derecha={<Ionicons name="chevron-forward" size={20} color={colors.ink} />} />
        ))}
        <View style={styles.salir}>
          <Boton texto="Cerrar sesión" variante="secundario" onPress={logout} />
        </View>
      </Bloque>
    </Pantalla>
  );
}

export default function MasNavigator() {
  return (
    <Stack.Navigator screenOptions={opcionesPila}>
      <Stack.Screen name="MasMenu" component={MasMenu} options={listaPrincipal('Más')} />
      <Stack.Screen name="Productores" component={ProductoresScreen} />
      <Stack.Screen name="Companias" component={CompaniasScreen} />
      <Stack.Screen name="ReclamosList" component={ReclamosScreen} />
      {pantallasDetalle(Stack)}
      <Stack.Screen name="NuevoReclamo" component={NuevoReclamoScreen} />
      <Stack.Screen name="CambiarContrasena" component={CambiarContrasenaScreen} />
      <Stack.Screen name="Reportes" component={ReportesScreen} />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  bloque: { flexGrow: 1, paddingTop: 20 },
  titulo: { marginBottom: 20 },
  salir: { marginTop: 'auto', paddingTop: 32 },
});
