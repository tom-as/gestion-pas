import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { navigationRef } from '../lib/navigationRef';
import { useAuth } from '../hooks/useAuth';
import AuthNavigator from './AuthNavigator';
import AppNavigator from './AppNavigator';
import LoadingState from '../components/LoadingState';

export default function RootNavigator() {
  const { user, isLoading } = useAuth();

  if (isLoading) return <LoadingState />;

  return (
    <NavigationContainer ref={navigationRef}>
      {user ? <AppNavigator /> : <AuthNavigator />}
    </NavigationContainer>
  );
}
