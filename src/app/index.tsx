import AsyncStorage from '@react-native-async-storage/async-storage';
import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { Logo } from '../components/Logo';
import { Panda } from '../components/Panda';
import { useAuth } from '../data/hooks';
import { c } from '../theme';

const SEEN = 'intro-seen';

/** The intro: a ball bounces in, the panda heads it, and it lands as the tail of the Q. Plays once. Tap to skip. */
export default function Intro() {
  const { me } = useAuth();
  const still = useReducedMotion();
  const [done, setDone] = useState<boolean | null>(null);
  useEffect(() => { AsyncStorage.getItem(SEEN).then((v) => setDone(!!v || still)).catch(() => setDone(true)); }, [still]);
  useEffect(() => {
    if (done !== false) return;
    AsyncStorage.setItem(SEEN, '1').catch(() => {});
    const id = setTimeout(() => setDone(true), 3400);
    return () => clearTimeout(id);
  }, [done]);
  if (done === null) return <View style={{ flex: 1, backgroundColor: c.teal }} />;
  if (done) return <Redirect href={me ? '/home' : '/sign-in'} />;
  return <Pressable accessibilityRole="button" accessibilityLabel="Skip intro" onPress={() => setDone(true)} style={{ flex: 1, backgroundColor: c.teal, overflow: 'hidden' }}><Scene /></Pressable>;
}

function Scene() {
  const { width: W, height: H } = useWindowDimensions();
  const logo = 54;
  const logoTop = H * 0.16;
  const pandaW = Math.min(240, W * 0.62);
  const floor = H * 0.68;
  const headY = H * 0.36;
  // Where the ball belongs in the logo: 76/96 across the icon. The lockup is about 5 icons wide.
  const lockup = logo * 4.86;
  const end = { x: W / 2 - lockup / 2 + (76 / 96) * logo, y: logoTop + (76 / 96) * logo };
  const size = 56;
  const endScale = ((30 / 96) * logo) / size;

  const y = useSharedValue(-size);
  const squash = useSharedValue(0);
  const fly = useSharedValue(0);
  const jump = useSharedValue(0);
  const show = useSharedValue(0);
  useEffect(() => {
    const up = Easing.out(Easing.quad);
    const down = Easing.in(Easing.quad);
    y.value = withDelay(150, withSequence(withTiming(floor, { duration: 420, easing: down }), withTiming(headY - size, { duration: 420, easing: up }), withTiming(headY, { duration: 260, easing: down })));
    squash.value = withDelay(540, withSequence(withTiming(1, { duration: 40 }), withTiming(0, { duration: 110 })));
    jump.value = withDelay(800, withTiming(1, { duration: 450, easing: Easing.out(Easing.back(1.3)) }));
    fly.value = withDelay(1250, withTiming(1, { duration: 520, easing: Easing.inOut(Easing.quad) }));
    show.value = withDelay(1740, withTiming(1, { duration: 220 }));
  }, [y, squash, fly, jump, show, floor, headY]);

  const ball = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(fly.value, [0, 1], [W / 2, end.x]) - size / 2 },
      { translateY: interpolate(fly.value, [0, 1], [y.value, end.y]) - size / 2 },
      { scaleX: interpolate(fly.value, [0, 1], [1, endScale]) * (1 + squash.value * 0.25) },
      { scaleY: interpolate(fly.value, [0, 1], [1, endScale]) * (1 - squash.value * 0.28) },
    ],
  }));
  const panda = useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(jump.value, [0, 1], [H, headY + size / 2 - pandaW * 0.07]) }] }));
  const lock = useAnimatedStyle(() => ({ opacity: show.value }));
  return (
    <>
      <View style={{ position: 'absolute', left: 24, right: 24, top: -40, height: H * 0.62, borderWidth: 3, borderColor: 'rgba(255,255,255,.3)', borderRadius: 4 }} />
      <View style={{ position: 'absolute', left: 0, right: 0, top: H * 0.34, height: 4, backgroundColor: 'rgba(255,255,255,.3)' }} />
      <Animated.View style={[{ position: 'absolute', top: logoTop, left: W / 2 - lockup / 2 }, lock]}><Logo size={logo} /></Animated.View>
      <Animated.View style={[{ position: 'absolute', left: (W - pandaW) / 2 }, panda]}><Panda pose="cheer" width={pandaW} delay={1000} /></Animated.View>
      <Animated.View style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: c.yellow }, ball]} />
    </>
  );
}
