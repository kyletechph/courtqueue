import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import type { NotificationResponse } from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { api } from '../data';

// Expo Go and browsers can't receive push alerts, so the package is only loaded in a real build.
const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const Notifications = Platform.OS === 'web' || inExpoGo ? null : (require('expo-notifications') as typeof import('expo-notifications'));
if (Notifications) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

/** Asks for permission and saves this phone's address, so "Your turn" arrives with the app closed. */
export async function registerPush() {
  if (!Notifications || api.demo || !Device.isDevice) return;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('your-turn', { name: 'Your turn', importance: Notifications.AndroidImportance.MAX, vibrationPattern: [0, 400, 200, 400] });
    }
    const { granted } = await Notifications.requestPermissionsAsync();
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    if (!granted || !projectId) return;
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api.savePushToken(data);
  } catch (e) {
    console.warn('Push alerts are off:', e);
  }
}

/** Tapping an alert opens the right screen. */
export function usePushTaps(ready: boolean) {
  useEffect(() => {
    if (!Notifications || !ready) return;
    const open = (r: NotificationResponse | null) => {
      const d = r?.notification.request.content.data as { session?: string; match?: string } | undefined;
      if (d?.match && d.session) router.push({ pathname: '/turn/[match]', params: { match: d.match, session: d.session } });
      else if (d?.session) router.push({ pathname: '/session/[id]', params: { id: d.session } });
    };
    open(Notifications.getLastNotificationResponse());
    Notifications.clearLastNotificationResponse();
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [ready]);
}
