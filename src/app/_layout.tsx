import { Barlow_500Medium, Barlow_600SemiBold, Barlow_700Bold } from '@expo-google-fonts/barlow';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { focusManager, onlineManager } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { TurnWatcher } from '../components/TurnWatcher';
import { api } from '../data';
import { AuthProvider, queryClient, useAuth } from '../data/hooks';
import { registerPush, usePushTaps } from '../lib/push';
import { c } from '../theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: 'courtqueue-cache' });

if (Platform.OS !== 'web') {
  onlineManager.setEventListener((set) => NetInfo.addEventListener((s) => set(s.isConnected !== false)));
  AppState.addEventListener('change', (s) => focusManager.setFocused(s === 'active'));
}

function Screens() {
  const { me, ready } = useAuth();
  useEffect(() => { if (me) registerPush(); }, [me]);
  usePushTaps(!!me);
  if (!ready) return null;
  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Screen name="index" options={{ animation: 'none' }} />
        <Stack.Protected guard={!me}><Stack.Screen name="sign-in" options={{ animation: 'none' }} /></Stack.Protected>
        <Stack.Protected guard={!!me}>
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          <Stack.Screen name="turn/[match]" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="session/[id]" />
          <Stack.Screen name="host/[id]" />
          <Stack.Screen name="club/[id]" />
          <Stack.Screen name="player/[id]" />
          <Stack.Screen name="ranking/[id]" />
          <Stack.Screen name="score/[match]" />
          <Stack.Screen name="after/[match]" />
          <Stack.Screen name="alerts" />
          <Stack.Screen name="create" />
          <Stack.Screen name="new-club" />
          <Stack.Screen name="edit-profile" />
          <Stack.Screen name="history" />
          <Stack.Screen name="map" />
        </Stack.Protected>
      </Stack>
      {me ? <TurnWatcher me={me} /> : null}
    </>
  );
}

export default function Layout() {
  const [fonts, error] = useFonts({ Barlow_500Medium, Barlow_600SemiBold, Barlow_700Bold, BarlowCondensed_700Bold });
  useEffect(() => { if (fonts || error) SplashScreen.hideAsync().catch(() => {}); }, [fonts, error]);
  if (!fonts && !error) return null;
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: 24 * 3600_000, buster: '1', dehydrateOptions: { shouldDehydrateQuery: (q) => !api.demo && q.state.status === 'success' } }}>
      <AuthProvider><Screens /></AuthProvider>
    </PersistQueryClientProvider>
  );
}
