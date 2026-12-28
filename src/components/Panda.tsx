import { useEffect } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { c } from '../theme';

export type Pose = 'wave' | 'cheer' | 'rest' | 'shrug' | 'look' | 'go';
const { ink: I, card: W, teal: T, tint: L } = c;
const HEAD = 'M120 26C166 26 190 50 190 86C190 124 164 142 120 142C76 142 50 124 50 86C50 50 74 26 120 26Z';
const TORSO = 'M120 128C158 128 176 160 176 196C176 226 156 240 120 240C84 240 64 226 64 196C64 160 82 128 120 128Z';
const ZZZ = 'M196 40H214L196 60H214M218 10H232L218 26H232';

type Def = { eyes: 'open' | 'side' | 'happy' | 'sleep'; mouth: string; big?: boolean; arms: [string, string]; pivot: [[number, number], [number, number]]; ball?: [number, number]; swing: [number, number]; description: string };
const SMILE = 'M108 119Q114 127 120 119Q126 127 132 119';
const poses: Record<Pose, Def> = {
  wave: { eyes: 'open', mouth: SMILE, arms: ['M78 160Q52 176 54 200', 'M164 158Q202 146 206 104'], pivot: [[78, 160], [164, 158]], ball: [54, 212], swing: [0, 14], description: 'Panda waving' },
  cheer: { eyes: 'happy', mouth: '', big: true, arms: ['M78 158Q38 146 32 104', 'M162 158Q202 146 208 104'], pivot: [[78, 158], [162, 158]], swing: [-12, 12], description: 'Panda cheering' },
  rest: { eyes: 'sleep', mouth: SMILE, arms: ['M80 164Q66 194 98 206', 'M160 164Q174 194 142 206'], pivot: [[80, 164], [160, 164]], swing: [0, 0], description: 'Panda sleeping' },
  shrug: { eyes: 'open', mouth: 'M109 127Q120 117 131 127', arms: ['M80 160Q54 186 26 164', 'M160 160Q186 186 214 164'], pivot: [[80, 160], [160, 160]], swing: [8, -8], description: 'Panda shrugging' },
  look: { eyes: 'side', mouth: 'M110 124H130', arms: ['M80 164Q66 194 98 206', 'M160 164Q174 194 142 206'], pivot: [[80, 164], [160, 164]], ball: [120, 204], swing: [0, 0], description: 'Panda looking around' },
  go: { eyes: 'happy', mouth: '', big: true, arms: ['M80 162Q58 182 70 208', 'M160 160Q190 158 222 150'], pivot: [[80, 162], [160, 160]], swing: [0, -12], description: 'Panda pointing to the court' },
};

const fill = StyleSheet.absoluteFill;
function Layer({ children }: { children: React.ReactNode }) {
  return <View style={fill}><Svg width="100%" height="100%" viewBox="0 0 240 264">{children}</Svg></View>;
}

/** The club mascot. Moves a little, then rests. Stands still when "reduce motion" is on. */
export function Panda({ pose, width = 120, style, delay = 400 }: { pose: Pose; width?: number; style?: ViewStyle; delay?: number }) {
  const p = poses[pose];
  const still = useReducedMotion();
  const swing = useSharedValue(0);
  const breathe = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    const ease = { duration: 230, easing: Easing.inOut(Easing.quad) };
    swing.value = withDelay(delay, withRepeat(withSequence(
      withTiming(1, ease), withTiming(-0.3, ease), withTiming(1, ease), withTiming(-0.3, ease), withTiming(0, ease), withTiming(0, { duration: 3200 }),
    ), -1));
    breathe.value = withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => { cancelAnimation(swing); cancelAnimation(breathe); };
  }, [still, delay, pose, swing, breathe]);

  const left = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.value * p.swing[0]}deg` }] }));
  const right = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.value * p.swing[1]}deg` }] }));
  const head = useAnimatedStyle(() => ({ transform: [{ translateY: breathe.value * (pose === 'rest' ? width / 60 : width / 160) }] }));
  const z = useAnimatedStyle(() => ({ opacity: 1 - breathe.value * 0.7, transform: [{ translateY: -breathe.value * width / 24 }] }));
  const arm = (i: 0 | 1, outline: boolean) => (
    <Animated.View key={`${i}-${outline}`} style={[fill, { transformOrigin: `${(p.pivot[i][0] / 240) * 100}% ${(p.pivot[i][1] / 264) * 100}%` }, i ? right : left]}>
      <Svg width="100%" height="100%" viewBox="0 0 240 264">
        <Path d={p.arms[i]} fill="none" stroke={outline ? W : I} strokeWidth={outline ? 38 : 26} strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
  const line = { fill: 'none', strokeWidth: 4.5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  const legs = <><Ellipse cx={82} cy={236} rx={28} ry={20} /><Ellipse cx={158} cy={236} rx={28} ry={20} /></>;
  const ears = <><Circle cx={66} cy={38} r={22} /><Circle cx={174} cy={38} r={22} /></>;
  const dx = p.eyes === 'side' ? 4 : 0;
  return (
    <View style={[{ width, height: (width * 264) / 240 }, style]} accessible accessibilityRole="image" accessibilityLabel={p.description}>
      {arm(0, true)}{arm(1, true)}
      <Layer>
        <G fill={W} stroke={W} strokeWidth={12} strokeLinejoin="round">{ears}<Path d={HEAD} /><Path d={TORSO} />{legs}{p.ball && <Circle cx={p.ball[0]} cy={p.ball[1]} r={21} />}</G>
        <Path d={TORSO} fill={W} stroke={I} strokeWidth={5} />
        <Path d="M70 168C78 144 96 128 120 128C144 128 162 144 170 168C142 180 98 180 70 168Z" fill={I} />
        <G fill={I}>{legs}</G>
        <Ellipse cx={80} cy={238} rx={12} ry={8} fill={L} /><Ellipse cx={160} cy={238} rx={12} ry={8} fill={L} />
      </Layer>
      {arm(0, false)}{arm(1, false)}
      {p.ball && (
        <Layer>
          <Circle cx={p.ball[0]} cy={p.ball[1]} r={19} fill={L} stroke={I} strokeWidth={5} />
          {[[-6, -5], [6, -5], [0, 6]].map(([x, y]) => <Circle key={x} cx={p.ball![0] + x} cy={p.ball![1] + y} r={2.8} fill={I} />)}
        </Layer>
      )}
      <Animated.View style={[fill, head]}>
        <Svg width="100%" height="100%" viewBox="0 0 240 264">
          <G fill={I}>{ears}</G>
          <Path d={HEAD} fill={W} stroke={I} strokeWidth={5} />
          <Path d="M56 60C62 38 86 26 120 26C154 26 178 38 184 60C164 50 144 47 120 47C96 47 76 50 56 60Z" fill={T} stroke={I} strokeWidth={5} strokeLinejoin="round" />
          <Ellipse cx={91} cy={94} rx={17} ry={21} fill={I} transform="rotate(24 91 94)" />
          <Ellipse cx={149} cy={94} rx={17} ry={21} fill={I} transform="rotate(-24 149 94)" />
          {p.eyes === 'open' || p.eyes === 'side' ? (
            <>
              <Circle cx={93} cy={93} r={8} fill={W} /><Circle cx={147} cy={93} r={8} fill={W} />
              <Circle cx={94 + dx} cy={93} r={4.5} fill={I} /><Circle cx={146 + dx} cy={93} r={4.5} fill={I} />
            </>
          ) : (
            <Path {...line} strokeWidth={5} stroke={W} d={p.eyes === 'happy' ? 'M84 97Q93 84 102 97M138 97Q147 84 156 97' : 'M84 92Q93 102 102 92M138 92Q147 102 156 92'} />
          )}
          <Path d="M112 106H128Q129 114 120 116Q111 114 112 106Z" fill={I} />
          {p.big ? <Path d="M105 118H135C135 130 129 136 120 136C111 136 105 130 105 118Z" fill={I} /> : <Path {...line} stroke={I} d={p.mouth} />}
        </Svg>
      </Animated.View>
      {pose === 'rest' && (
        <Animated.View style={[fill, z]}>
          <Svg width="100%" height="100%" viewBox="0 0 240 264"><Path d={ZZZ} {...line} stroke={W} strokeWidth={16} /><Path d={ZZZ} {...line} stroke={T} strokeWidth={6} /></Svg>
        </Animated.View>
      )}
    </View>
  );
}
