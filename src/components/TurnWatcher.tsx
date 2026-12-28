import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { myMatch, useCurrentSession, useLive } from '../data/hooks';

/** Watches the queue from every screen. The moment you are called, the yellow screen takes over. */
export function TurnWatcher({ me }: { me: string }) {
  const { current } = useCurrentSession();
  const { data } = useLive(current?.id);
  const shown = useRef<string | null>(null);
  const m = data && myMatch(data, me);
  const id = m?.status === 'called' && !m.on_my_way.includes(me) ? m.id : null;
  const session = data?.session.id;
  useEffect(() => {
    if (!id || !session || shown.current === id) return;
    shown.current = id;
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    router.push({ pathname: '/turn/[match]', params: { match: id, session } });
  }, [id, session]);
  return null;
}
