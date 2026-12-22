import React from 'react';
import { createBottomTabNavigator, type BottomTabNavigationOptions } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { UserRole } from '@gestion-pas/types';
import { useAuth } from '../hooks/useAuth';

import DashboardScreen from '../screens/shared/DashboardScreen';
import { AseguradosStack } from './stacks/AseguradosStack';
import { PolizasStack } from './stacks/PolizasStack';
import { SiniestrosStack } from './stacks/SiniestrosStack';
import { ReclamosStack } from './stacks/ReclamosStack';
import MasNavigator from './MasNavigator';
import { colors, fuente } from '../theme/tokens';

const Tab = createBottomTabNavigator();

const OPCIONES: BottomTabNavigationOptions = {
  headerShown: false,
  tabBarIconStyle: { height: 24 },
  tabBarStyle: { backgroundColor: colors.panel, borderTopColor: colors.linea },
  tabBarActiveTintColor: colors.ink,
  tabBarInactiveTintColor: colors.mut,
  tabBarLabelStyle: { fontFamily: fuente.negrita, fontSize: 11, lineHeight: 15 },
  tabBarAllowFontScaling: false,
  sceneStyle: { backgroundColor: colors.fondo },
};

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

function tabIcon(name: IoniconsName) {
  return ({ color }: { color: string }) => <Ionicons name={name} size={22} color={color} />;
}

/** Tabs for asegurado role: Mis Pólizas / Mis Siniestros / Mis Reclamos / Más */
function AseguradoTabs() {
  return (
    <Tab.Navigator screenOptions={OPCIONES}>
      <Tab.Screen
        name="MisPolizas"
        component={PolizasStack}
        options={{ title: 'Mis pólizas', tabBarIcon: tabIcon('shield-outline') }}
      />
      <Tab.Screen
        name="MisSiniestros"
        component={SiniestrosStack}
        options={{ title: 'Mis siniestros', tabBarIcon: tabIcon('warning-outline') }}
      />
      <Tab.Screen
        name="MisReclamos"
        component={ReclamosStack}
        options={{ title: 'Mis reclamos', tabBarIcon: tabIcon('chatbox-outline') }}
      />
      <Tab.Screen
        name="Mas"
        component={MasNavigator}
        options={{ title: 'Más', tabBarIcon: tabIcon('ellipsis-horizontal-outline') }}
      />
    </Tab.Navigator>
  );
}

/** Tabs for productor role */
function ProductorTabs() {
  return (
    <Tab.Navigator screenOptions={OPCIONES}>
      <Tab.Screen
        name="Asegurados"
        component={AseguradosStack}
        options={{ title: 'Asegurados', tabBarIcon: tabIcon('person-outline') }}
      />
      <Tab.Screen
        name="Polizas"
        component={PolizasStack}
        options={{ title: 'Pólizas', tabBarIcon: tabIcon('shield-outline') }}
      />
      <Tab.Screen
        name="Siniestros"
        component={SiniestrosStack}
        options={{ title: 'Siniestros', tabBarIcon: tabIcon('warning-outline') }}
      />
      <Tab.Screen
        name="Reclamos"
        component={ReclamosStack}
        options={{ title: 'Reclamos', tabBarIcon: tabIcon('chatbox-outline') }}
      />
      <Tab.Screen
        name="Mas"
        component={MasNavigator}
        options={{ title: 'Más', tabBarIcon: tabIcon('ellipsis-horizontal-outline') }}
      />
    </Tab.Navigator>
  );
}

/** Tabs for organizador role — 5 tabs: Inicio / Asegurados / Pólizas / Siniestros / Más */
function OrganizadorTabs() {
  return (
    <Tab.Navigator screenOptions={OPCIONES}>
      <Tab.Screen
        name="Inicio"
        component={DashboardScreen}
        options={{ title: 'Inicio', tabBarIcon: tabIcon('home-outline') }}
      />
      <Tab.Screen
        name="Asegurados"
        component={AseguradosStack}
        options={{ title: 'Asegurados', tabBarIcon: tabIcon('person-outline') }}
      />
      <Tab.Screen
        name="Polizas"
        component={PolizasStack}
        options={{ title: 'Pólizas', tabBarIcon: tabIcon('shield-outline') }}
      />
      <Tab.Screen
        name="Siniestros"
        component={SiniestrosStack}
        options={{ title: 'Siniestros', tabBarIcon: tabIcon('warning-outline') }}
      />
      <Tab.Screen
        name="Mas"
        component={MasNavigator}
        options={{ title: 'Más', tabBarIcon: tabIcon('ellipsis-horizontal-outline') }}
      />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { user } = useAuth();

  if (user?.perfil === UserRole.ASEGURADO) return <AseguradoTabs />;
  if (user?.perfil === UserRole.PRODUCTOR) return <ProductorTabs />;
  return <OrganizadorTabs />;
}
