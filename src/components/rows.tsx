import { router } from 'expo-router';
import { View } from 'react-native';
import type { ClubSummary, Entry, Live, SessionSummary, Side } from '../data/types';
import { day, dayNumber, peso, plural, sportName, time } from '../lib/format';
import { c } from '../theme';
import { Icon } from './Icon';
import { Badge, Card, initials, Row, Tag, TagKind, Txt } from './ui';

export const sideTag: Record<Side, TagKind> = { new: 'New', winners: 'Winners side', losers: 'Losers side' };
export const spotsLeft = (s: SessionSummary) => Math.max(0, s.player_limit - s.going);
export const statusTag = (s: SessionSummary, me?: string): TagKind =>
  me && s.host_id === me ? 'Hosting' : s.mine === 'waitlist' ? 'Waitlist' : s.mine ? 'Joined' : spotsLeft(s) ? 'Open' : 'Full';
const openSession = (id: string) => router.push({ pathname: '/session/[id]', params: { id } });

export function SessionCard({ s, me }: { s: SessionSummary; me?: string }) {
  return (
    <Card onPress={() => openSession(s.id)} label={`${s.name}, ${day(s.starts_at)} ${time(s.starts_at)}, ${s.going} of ${s.player_limit} players`} style={{ padding: 16 }}>
      <Row gap={16}>
        <View style={{ width: 56, paddingVertical: 6, borderRadius: 8, backgroundColor: c.ink, alignItems: 'center' }}><Txt k="tag" color="card">{day(s.starts_at)}</Txt><Txt k="l" color="card">{dayNumber(s.starts_at)}</Txt></View>
        <View style={{ flex: 1 }}>
          <Txt k="s">{s.name}</Txt><Txt k="small" color="inkSoft">{time(s.starts_at)}, {s.venue.area}</Txt>
          <Row between><Txt k="tag">{s.going}/{s.player_limit} players</Txt><Tag kind={statusTag(s, me)} /></Row>
        </View>
      </Row>
    </Card>
  );
}

/** Used in Find. The number that matters, spots left, is the biggest thing on it. */
export function GameCard({ s }: { s: SessionSummary }) {
  const left = spotsLeft(s);
  return (
    <Card onPress={() => openSession(s.id)} label={`${s.name} by ${s.club.name}. ${left ? plural(left, 'spot') + ' left' : 'Full'}`} style={{ padding: 16 }}>
      <Row gap={12}>
        <View style={{ flex: 1 }}><Txt k="s">{s.name}</Txt><Txt k="small">{s.club.name}</Txt><Txt k="small" color="inkSoft">{s.venue.name}</Txt><Txt k="small" color="inkSoft">{sportName[s.club.sport]}, {peso(s.fee)}</Txt></View>
        <View style={{ width: 84, minHeight: 84, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: left ? c.teal : c.bg, borderWidth: left ? 0 : 1.5, borderColor: c.ink }}>
          {left ? <><Txt k="xl" color="card" maxFontSizeMultiplier={1}>{left}</Txt><Txt k="tag" color="card" maxFontSizeMultiplier={1}>{left === 1 ? 'spot left' : 'spots left'}</Txt></> : <><Icon name="lock" /><Txt k="s">Full</Txt></>}
        </View>
      </Row>
    </Card>
  );
}

export function ClubCard({ x }: { x: ClubSummary }) {
  return (
    <Card onPress={() => router.push({ pathname: '/club/[id]', params: { id: x.id } })} label={x.name} style={{ padding: 16 }}>
      <Row gap={16}>
        <View style={{ width: 56, height: 48, borderRadius: 8, backgroundColor: c.teal, alignItems: 'center', justifyContent: 'center' }}><Txt k="m" color="card" maxFontSizeMultiplier={1}>{initials(x.name)}</Txt></View>
        <View style={{ flex: 1 }}><Txt k="s">{x.name}</Txt><Txt k="small" color="inkSoft">{sportName[x.sport]}, {plural(x.members, 'member')}{x.mine === 'host' ? '. You host' : x.mine ? '. Joined' : ''}</Txt></View>
        <Icon name="next" />
      </Row>
    </Card>
  );
}

export function PersonRow({ id, name, note, end, me }: { id: string; name: string; note: string; end?: string; me?: boolean }) {
  return (
    <Card onPress={() => router.push(me ? '/me' : { pathname: '/player/[id]', params: { id } })} label={name} style={{ borderWidth: 0, borderRadius: 0, paddingHorizontal: 16, paddingVertical: 8, ...(me && { backgroundColor: c.tint }) }}>
      <Row gap={16}><Badge name={name} /><View style={{ flex: 1 }}><Txt k="name">{me ? 'You' : name}</Txt><Txt k="small" color="inkSoft">{note}</Txt></View>{end ? <Txt k="tag">{end}</Txt> : null}</Row>
    </Card>
  );
}

export function PairRow({ place, e, live, me }: { place: number | string; e: Entry; live: Live; me: string }) {
  const mine = e.player1 === me || e.player2 === me;
  const [a, b] = e.player2 === me ? [e.player2, e.player1] : [e.player1, e.player2];
  const n = (p: string | null) => (p === null ? 'Partner needed' : p === me ? 'You' : live.names[p] ?? 'Player');
  return (
    <Row style={{ paddingHorizontal: 16, paddingVertical: 8, ...(mine && { backgroundColor: c.tint, borderWidth: 2, borderColor: c.teal, borderRadius: 8 }) }}>
      <Txt k="l" style={{ width: 32 }}>{place}</Txt>
      <View style={{ flex: 1 }}><Txt k="name">{n(a)}</Txt><Txt k="name">{n(b)}</Txt></View>
      <Tag kind={sideTag[e.side]} />
    </Row>
  );
}
