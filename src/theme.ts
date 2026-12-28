import { TextStyle } from 'react-native';

export const c = {
  ink: '#14213D', inkSoft: '#4A5670', teal: '#0B6E69', tint: '#D9EBE9',
  /** Only for "your turn" and the main live action, always with ink text on it. */
  yellow: '#FFD23F',
  bg: '#F4F7F6', card: '#FFFFFF', line: '#C9D5D3',
} as const;
export type Color = keyof typeof c;

const head = 'BarlowCondensed_700Bold';
export const t = {
  giant: { fontFamily: head, fontSize: 112, lineHeight: 112 },
  score: { fontFamily: head, fontSize: 88, lineHeight: 88 },
  xl: { fontFamily: head, fontSize: 48, lineHeight: 58 },
  l: { fontFamily: head, fontSize: 32, lineHeight: 36 },
  m: { fontFamily: head, fontSize: 28, lineHeight: 32 },
  s: { fontFamily: head, fontSize: 22, lineHeight: 26 },
  name: { fontFamily: 'Barlow_600SemiBold', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Barlow_500Medium', fontSize: 18, lineHeight: 24 },
  small: { fontFamily: 'Barlow_500Medium', fontSize: 16, lineHeight: 24 },
  tag: { fontFamily: 'Barlow_600SemiBold', fontSize: 16, lineHeight: 24 },
  button: { fontFamily: 'Barlow_700Bold', fontSize: 18, lineHeight: 24 },
} satisfies Record<string, TextStyle>;
export type TextKind = keyof typeof t;
