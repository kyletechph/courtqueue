import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { c } from '../theme';
import { Txt } from './ui';

/** The Q: a court from above. Its tail is the ball. The gap around the ball is really cut out. */
export function LogoIcon({ size = 48, court = c.card, ball = c.yellow }: { size?: number; court?: string; ball?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 96 96">
      <Defs><ClipPath id="gap"><Path clipRule="evenodd" d="M0 0H96V96H0ZM54.500 76a21.500 21.500 0 1 0 43 0a21.500 21.500 0 1 0-43 0Z" /></ClipPath></Defs>
      <G clipPath="url(#gap)">
        <Rect x={10.5} y={10.5} width={66} height={66} rx={23} fill="none" stroke={court} strokeWidth={13} />
        <Rect x={38.5} y={28} width={10} height={31} fill={court} />
      </G>
      <Circle cx={76} cy={76} r={15} fill={ball} />
    </Svg>
  );
}

export function Logo({ size = 54 }: { size?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size / 6 }} accessible accessibilityRole="header" accessibilityLabel="CourtQueue">
      <LogoIcon size={size} />
      <Txt k="xl" color="card" style={{ fontSize: size * 0.89, lineHeight: size }}>CourtQueue</Txt>
    </View>
  );
}
