import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, TextProps, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { c, Color, t, TextKind } from '../theme';
import { Icon, IconName } from './Icon';

export function Txt({ k = 'body', color = 'ink', style, ...rest }: TextProps & { k?: TextKind; color?: Color }) {
  return <Text maxFontSizeMultiplier={1.4} {...rest} style={[t[k], { color: c[color] }, style]} />;
}

export function Row({ children, style, gap = 8, between }: { children: ReactNode; style?: ViewStyle; gap?: number; between?: boolean }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, between && { justifyContent: 'space-between' }, style]}>{children}</View>;
}

export function Card({ children, style, onPress, label }: { children: ReactNode; style?: ViewStyle; onPress?: () => void; label?: string }) {
  if (!onPress) return <View style={[s.card, style]}>{children}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.card, style, pressed && { backgroundColor: c.tint }]}>{children}</Pressable>;
}

type BtnKind = 'primary' | 'secondary' | 'live' | 'ink';
const btn: Record<BtnKind, { bg: Color; fg: Color; border?: boolean }> = {
  primary: { bg: 'teal', fg: 'card' }, secondary: { bg: 'card', fg: 'ink', border: true }, live: { bg: 'yellow', fg: 'ink' }, ink: { bg: 'ink', fg: 'card' },
};
/** A button with a solid bottom edge, so it looks pressable even in strong sun. */
export function Btn({ title, onPress, kind = 'primary', big, small, busy, disabled, style }: {
  title: string; onPress: () => void; kind?: BtnKind; big?: boolean; small?: boolean; busy?: boolean; disabled?: boolean; style?: ViewStyle;
}) {
  const b = btn[kind];
  const off = busy || disabled;
  const edge = kind === 'ink' ? 0 : small ? 2 : 4;
  const r = small ? 8 : 16;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: !!off, busy: !!busy }} disabled={off} onPress={onPress} style={[{ opacity: disabled ? 0.5 : 1 }, style]}>
      {({ pressed }) => (
        <View style={{ backgroundColor: c.ink, borderRadius: r, paddingBottom: pressed ? 0 : edge, marginTop: pressed ? edge : 0 }}>
          <View style={[{ backgroundColor: c[b.bg], borderRadius: r, minHeight: big ? 80 : small ? 48 : 56, paddingHorizontal: small ? 12 : 16, alignItems: 'center', justifyContent: 'center' }, b.border && { borderWidth: 2, borderColor: c.ink }]}>
            {busy ? <ActivityIndicator color={c[b.fg]} /> : <Txt k={big ? 'l' : small ? 'tag' : 'button'} color={b.fg} style={{ textAlign: 'center' }}>{title}</Txt>}
          </View>
        </View>
      )}
    </Pressable>
  );
}

export type TagKind = 'New' | 'Winners side' | 'Losers side' | 'Playing' | 'Paused' | 'Joined' | 'Open' | 'Full' | 'Won' | 'Lost' | 'Waitlist' | 'Hosting';
const tags: Record<TagKind, [IconName, Color, Color, Color]> = {
  New: ['plus', 'tint', 'ink', 'teal'], 'Winners side': ['up', 'teal', 'card', 'teal'], 'Losers side': ['down', 'card', 'ink', 'ink'],
  Playing: ['play', 'ink', 'card', 'ink'], Paused: ['pause', 'bg', 'inkSoft', 'inkSoft'], Joined: ['check', 'tint', 'ink', 'teal'],
  Open: ['plus', 'card', 'ink', 'teal'], Full: ['lock', 'bg', 'ink', 'ink'], Won: ['up', 'teal', 'card', 'teal'], Lost: ['down', 'card', 'ink', 'ink'],
  Waitlist: ['history', 'bg', 'ink', 'ink'], Hosting: ['court', 'tint', 'ink', 'teal'],
};
/** Always an icon plus a word, never colour alone. */
export function Tag({ kind }: { kind: TagKind }) {
  const [icon, bg, fg, line] = tags[kind];
  return (
    <View style={[s.tag, { backgroundColor: c[bg], borderColor: c[line] }, kind === 'Paused' && { borderStyle: 'dashed' }]}>
      <Icon name={icon} size={16} color={fg} /><Txt k="tag" color={fg}>{kind}</Txt>
    </View>
  );
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} accessibilityLabel={label} onPress={onPress} style={[s.chip, on && { backgroundColor: c.ink }]}>
      {on && <Icon name="check" size={16} color="card" />}<Txt k="tag" color={on ? 'card' : 'ink'}>{label}</Txt>
    </Pressable>
  );
}

/** A yes or no the host can tap, like Here or Paid. */
export function Toggle({ on, yes, no, onPress, label }: { on: boolean; yes: string; no: string; onPress: () => void; label: string }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={onPress} style={[s.toggle, on && { backgroundColor: c.teal, borderColor: c.teal }]}>
      {on && <Icon name="check" size={16} color="card" />}<Txt k="tag" color={on ? 'card' : 'ink'}>{on ? yes : no}</Txt>
    </Pressable>
  );
}

export const initials = (name: string) => name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
export function Badge({ name, size = 48, dark }: { name: string; size?: number; dark?: boolean }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: dark ? c.teal : c.tint, borderWidth: 2, borderColor: c.card, alignItems: 'center', justifyContent: 'center' }}>
      <Txt k="s" color={dark ? 'card' : 'ink'} style={{ fontSize: size * 0.45, lineHeight: size * 0.55 }} maxFontSizeMultiplier={1}>{initials(name)}</Txt>
    </View>
  );
}

export function Tile({ label, value, unit }: { label: string; value: string | number; unit?: string }) {
  return (
    <View style={s.tile} accessible accessibilityLabel={`${label}: ${value} ${unit ?? ''}`}>
      <Txt k="tag">{label}</Txt>
      <Row gap={4} style={{ alignItems: 'baseline' }}>
        <Txt k="score" style={{ fontSize: 76, lineHeight: 78 }} maxFontSizeMultiplier={1}>{value}</Txt>{unit ? <Txt k="m" maxFontSizeMultiplier={1}>{unit}</Txt> : null}
      </Row>
    </View>
  );
}

export function Head({ title, note }: { title: string; note?: string }) {
  return <Row between><Txt k="m" accessibilityRole="header">{title}</Txt>{note ? <Txt k="small" color="inkSoft">{note}</Txt> : null}</Row>;
}

export function Fact({ icon, text }: { icon: IconName; text: string }) {
  return <Row gap={16} style={{ paddingVertical: 8, paddingHorizontal: 16 }}><Icon name={icon} color="teal" /><Txt style={{ flex: 1 }}>{text}</Txt></Row>;
}

export function Field({ label, help, error, ...rest }: TextInputProps & { label: string; help?: string; error?: string }) {
  return (
    <View style={{ gap: 8 }}>
      <Txt k="tag">{label}</Txt>
      <TextInput accessibilityLabel={label} placeholderTextColor={c.inkSoft} {...rest} style={[s.input, error ? { borderColor: c.ink, borderWidth: 3 } : null]} />
      {error ? <Row><Icon name="alert" size={20} /><Txt k="small" accessibilityLiveRegion="polite" style={{ flex: 1 }}>{error}</Txt></Row> : help ? <Txt k="small" color="inkSoft">{help}</Txt> : null}
    </View>
  );
}

export function Stepper({ label, value, onChange, min, max, step = 1, show }: { label: string; value: number; onChange: (n: number) => void; min: number; max: number; step?: number; show?: string }) {
  const Sq = ({ icon, to }: { icon: 'plus' | 'minus'; to: number }) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${icon === 'plus' ? 'More' : 'Fewer'}: ${label}`} disabled={to < min || to > max} onPress={() => onChange(to)}
      style={[s.sq, icon === 'plus' && { backgroundColor: c.teal }, (to < min || to > max) && { opacity: 0.4 }]}><Icon name={icon} color={icon === 'plus' ? 'card' : 'ink'} /></Pressable>
  );
  return (
    <Row style={{ paddingVertical: 8, paddingHorizontal: 16 }}>
      <Txt k="name" style={{ flex: 1 }}>{label}</Txt>
      <Sq icon="minus" to={value - step} /><Txt k={show ? 's' : 'l'} style={{ minWidth: 52, textAlign: 'center' }}>{show ?? value}</Txt><Sq icon="plus" to={value + step} />
    </Row>
  );
}

export function Note({ icon = 'alert', title, text, dark, children }: { icon?: IconName; title: string; text?: string; dark?: boolean; children?: ReactNode }) {
  return (
    <View accessibilityLiveRegion="polite" style={[s.card, { gap: 12, padding: 16, borderColor: c.ink, borderWidth: 2 }, dark && { backgroundColor: c.ink }]}>
      <Row gap={16}><Icon name={icon} color={dark ? 'card' : 'ink'} /><View style={{ flex: 1 }}><Txt k="name" color={dark ? 'card' : 'ink'}>{title}</Txt>{text ? <Txt k="small" color={dark ? 'card' : 'ink'}>{text}</Txt> : null}</View></Row>
      {children}
    </View>
  );
}

/** A screen: ink header, scrolling body, and an optional button bar that stays put. */
export function Screen({ title, subtitle, back, right, hero, tabs, children, foot, scroll = true, pad = 16 }: {
  title: string; subtitle?: string; back?: boolean; right?: ReactNode; hero?: ReactNode; tabs?: ReactNode; children?: ReactNode; foot?: ReactNode; scroll?: boolean; pad?: number;
}) {
  const i = useSafeAreaInsets();
  const inner = { padding: pad, gap: 16, paddingBottom: pad + 8 };
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style="light" />
      <View style={{ backgroundColor: c.ink, paddingTop: i.top + 8 }}>
        <Row style={{ paddingRight: 16, paddingLeft: back ? 0 : 16, minHeight: 60, paddingBottom: 8 }}>
          {back && <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} style={{ width: 48, height: 52, alignItems: 'center', justifyContent: 'center' }}><Icon name="back" color="card" /></Pressable>}
          <View style={{ flex: 1 }}><Txt k="m" color="card" accessibilityRole="header">{title}</Txt>{subtitle ? <Txt k="small" color="card">{subtitle}</Txt> : null}</View>
          {right}
        </Row>
        {hero ? <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 12 }}>{hero}</View> : null}
      </View>
      {tabs}
      {scroll ? <ScrollView contentContainerStyle={inner} keyboardShouldPersistTaps="handled">{children}</ScrollView> : <View style={{ flex: 1 }}>{children}</View>}
      {foot ? <View style={[s.foot, { paddingBottom: Math.max(16, i.bottom + 8) }]}>{foot}</View> : null}
    </View>
  );
}

export function TabBar<T extends string>({ items, value, onChange }: { items: readonly T[]; value: T; onChange: (v: T) => void }) {
  return (
    <View accessibilityRole="tablist" style={s.tabs}>
      {items.map((x) => (
        <Pressable key={x} accessibilityRole="tab" accessibilityState={{ selected: x === value }} accessibilityLabel={x} onPress={() => onChange(x)} style={{ flex: 1, alignItems: 'center', paddingTop: 12, gap: 8 }}>
          <Txt k="tag" color={x === value ? 'teal' : 'inkSoft'}>{x}</Txt>
          <View style={{ height: 4, width: 56, backgroundColor: x === value ? c.teal : 'transparent' }} />
        </Pressable>
      ))}
    </View>
  );
}

export function IconBtn({ icon, label, onPress, text, count }: { icon: IconName; label: string; onPress: () => void; text?: string; count?: number }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={s.iconBtn}>
      <Icon name={icon} />{text ? <Txt k="tag">{text}</Txt> : null}{count ? <Txt k="tag">{count}</Txt> : null}
    </Pressable>
  );
}

export function Loading() { return <View style={{ padding: 48 }}><ActivityIndicator size="large" color={c.teal} accessibilityLabel="Loading" /></View>; }
export function Failed({ error, retry }: { error: unknown; retry: () => void }) {
  return <Note title="That didn't load" text={error instanceof Error ? error.message : 'Check your connection.'}><Btn kind="secondary" title="Try again" onPress={retry} /></Note>;
}

const s = StyleSheet.create({
  card: { backgroundColor: c.card, borderRadius: 16, borderWidth: 1, borderColor: c.line, overflow: 'hidden' },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 8, borderWidth: 1.5, paddingHorizontal: 8, paddingVertical: 2.5 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 16, borderRadius: 24, borderWidth: 1.5, borderColor: c.ink, backgroundColor: c.card },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1.5, borderColor: c.ink, backgroundColor: c.card },
  tile: { flex: 1, backgroundColor: c.card, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 8 },
  input: { ...t.body, color: c.ink, minHeight: 56, borderRadius: 16, borderWidth: 1.5, borderColor: c.inkSoft, backgroundColor: c.card, paddingHorizontal: 16, paddingVertical: 12 },
  sq: { width: 48, height: 48, borderRadius: 16, borderWidth: 2, borderColor: c.ink, alignItems: 'center', justifyContent: 'center', backgroundColor: c.card },
  foot: { backgroundColor: c.card, borderTopWidth: 1, borderColor: c.line, padding: 16, gap: 8 },
  tabs: { flexDirection: 'row', backgroundColor: c.card, borderBottomWidth: 1, borderColor: c.line, paddingHorizontal: 4 },
  iconBtn: { flexDirection: 'row', gap: 8, minWidth: 48, minHeight: 48, paddingHorizontal: 12, borderRadius: 16, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' },
});
