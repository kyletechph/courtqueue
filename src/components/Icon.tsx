import Svg, { Path } from 'react-native-svg';
import { c, Color } from '../theme';

const d = {
  up: 'M12 20V5M5 11.5 12 4.5l7 7', down: 'M12 4v15M5 12.5l7 7 7-7', plus: 'M12 4v16M4 12h16', minus: 'M4 12h16',
  play: 'M7 4.5v15l12-7.5z', pause: 'M8 5v14M16 5v14', home: 'M4 11.5 12 4l8 7.5V20h-5.5v-5.5h-5V20H4z',
  queue: 'M4 6h3M11 6h9M4 12h3M11 12h9M4 18h3M11 18h9', history: 'M12 7v5.5l3.5 2M4 12a8 8 0 1 0 2.5-5.8L4 8.5M4 4v4.5h4.5',
  back: 'M15 4.5 7.5 12l7.5 7.5', next: 'M9 4.5 16.5 12 9 19.5', check: 'm4.5 12.5 5 5L19.5 7',
  alert: 'M12 4 21 20H3zM12 10v4M12 17v.1', offline: 'M3 4l18 17M5 12.5a10 10 0 0 1 4-2.3M14.5 10a10 10 0 0 1 4.5 2.5M8.5 16a5 5 0 0 1 6.5-.3M12 19.5v.1',
  pin: 'M12 21c4-4.5 6.500-7.500 6.500-11a6.500 6.500 0 0 0-13 0c0 3.500 2.500 6.500 6.500 11zM12 10v.1',
  calendar: 'M4 6h16v14H4zM4 10.500h16M8 3.500V7M16 3.500V7', court: 'M6 3h12v18H6zM3.500 12h17',
  players: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM3 20c0-3.500 2.500-5.500 6-5.500s6 2 6 5.500M16 4.500a3.500 3.500 0 0 1 0 6.200M18 15c2 .8 3 2.500 3 5',
  lock: 'M5 11h14v9H5zM8 11V8a4 4 0 0 1 8 0v3', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 7.500v.1',
  find: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16.500 16.500 21 21', me: 'M12 11.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20.500c0-4 3-6 7.500-6s7.500 2 7.500 6',
  bell: 'M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10.500 21h3', send: 'M4 12h15M13 5.500l6.500 6.500-6.500 6.500',
  inbox: 'M4 5h16v12h-8.500L7 20.500V17H4zM8 9.500h8M8 13h5',
} as const;
export type IconName = keyof typeof d;

export function Icon({ name, color = 'ink', size = 24 }: { name: IconName; color?: Color; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={d[name]} stroke={c[color]} fill={name === 'play' ? c[color] : 'none'} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
