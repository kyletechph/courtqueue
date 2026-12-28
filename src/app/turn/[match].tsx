import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInLeft, SlideInRight, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Panda } from '../../components/Panda';
import { Btn, Txt } from '../../components/ui';
import { api } from '../../data';
import { teams, useAct, useLive, useMe } from '../../data/hooks';
import { c } from '../../theme';

/** The whole phone turns yellow. Nothing else in the app looks like this. */
export default function YourTurn() {
  const { match, session } = useLocalSearchParams<{ match: string; session: string }>();
  const me = useMe();
  const i = useSafeAreaInsets();
  const { data: live } = useLive(session);
  const [w, setW] = useState(0);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/queue'));
  const go = useAct(api.onMyWay, () => router.dismissTo('/queue'));
  const m = live?.matches.find((x) => x.id === match);
  const gone = !!live && (!m || m.status === 'done');
  useEffect(() => { if (gone) close(); }, [gone]);
  if (!live || !m) return <View style={{ flex: 1, backgroundColor: c.yellow }} />;
  const t = teams(m, me);
  const n = (id: string) => live.names[id] ?? 'Player';
  const line = { backgroundColor: c.ink };
  return (
    <View style={{ flex: 1, backgroundColor: c.yellow, paddingTop: i.top + 16, paddingBottom: i.bottom + 16, paddingHorizontal: 16, gap: 16 }}>
      <StatusBar style="dark" />
      <View accessible accessibilityLiveRegion="assertive" accessibilityLabel={`Your turn. Court ${m.court}`}>
        <Txt k="l">Your turn</Txt>
        <Animated.View entering={ZoomIn.duration(350)}><Txt k="giant" adjustsFontSizeToFit numberOfLines={1} maxFontSizeMultiplier={1}>Court {m.court}</Txt></Animated.View>
      </View>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flex: 1, borderWidth: 4, borderColor: c.ink, borderRadius: 16, overflow: 'hidden' }}>
        <Animated.View entering={FadeInLeft.delay(200)} style={{ flex: 1, padding: 20, justifyContent: 'center' }}><Txt k="name">Opponents</Txt>{t.them.map((p) => <Txt key={p} k="xl" adjustsFontSizeToFit numberOfLines={1}>{n(p)}</Txt>)}</Animated.View>
        <View style={{ height: 72, justifyContent: 'space-between' }}><View style={[line, { height: 2 }]} /><View style={[line, { height: 6 }]} /><View style={[line, { height: 2 }]} /></View>
        <Animated.View entering={FadeInLeft.delay(350)} style={{ flex: 1, padding: 20, justifyContent: 'center', paddingRight: w * 0.42 }}><Txt k="name">Your partner</Txt>{n(t.partner).split(' ').map((x, k) => <Txt key={k} k="xl" adjustsFontSizeToFit numberOfLines={1}>{x}</Txt>)}</Animated.View>
        <Animated.View entering={SlideInRight.delay(400).duration(400)} style={{ position: 'absolute', right: 8, bottom: 4 }}><Panda pose="go" width={Math.min(150, w * 0.4)} /></Animated.View>
      </View>
      <Btn title="On my way" kind="ink" big busy={go.busy} onPress={() => go.run(m.id)} />
    </View>
  );
}
