import { StyleSheet, View } from 'react-native';
import { first, short } from '../data/hooks';
import type { Live, Match } from '../data/types';
import { minutesLeft } from '../queue/estimate';
import { c } from '../theme';
import { Icon } from './Icon';
import { Card, Row, Txt } from './ui';

/** One court from above, with the names on each side of the net. */
export function CourtCard({ court, match, live, stale }: { court: number; match?: Match; live: Live; stale?: string }) {
  const n = (id: string) => short(live.names[id]);
  const label = !match ? 'Free now' : stale ? `As of ${stale}` : match.status === 'called' ? 'Starting' : `${minutesLeft(match, live.session.minutes_per_game)} min left`;
  const spoken = match ? `Court ${court}. ${first(live.names[match.a1])} and ${first(live.names[match.a2])} against ${first(live.names[match.b1])} and ${first(live.names[match.b2])}. ${label}` : `Court ${court}. Free now`;
  const line = match ? c.card : c.teal;
  const Side = ({ ids }: { ids?: string[] }) => (
    <View style={{ height: 56, alignItems: 'center', justifyContent: 'center' }}>{ids?.map((p) => <Txt key={p} k="name" color="card" numberOfLines={1} maxFontSizeMultiplier={1.1}>{n(p)}</Txt>)}</View>
  );
  return (
    <Card style={{ padding: 8, gap: 8, flexGrow: 1, flexBasis: '45%' }}>
      <View accessible accessibilityLabel={spoken} style={{ gap: 8 }}>
        <Row between gap={4}>
          <Txt k="m" maxFontSizeMultiplier={1.1}>Court {court}</Txt>
          <Row gap={4}><Icon name={!match ? 'check' : match.status === 'called' ? 'bell' : 'play'} size={16} /><Txt k="tag" maxFontSizeMultiplier={1.1}>{!match ? 'Ready' : match.status === 'called' ? 'Called' : 'Playing'}</Txt></Row>
        </Row>
        <View style={{ backgroundColor: match ? c.teal : c.tint, borderRadius: 8, padding: 6 }}>
          <View style={{ borderWidth: 2, borderColor: line, borderRadius: 4 }}>
            <Side ids={match && [match.a1, match.a2]} />
            <View style={{ height: 50, borderTopWidth: 2, borderBottomWidth: 2, borderColor: line, alignItems: 'center', justifyContent: 'center' }}>
              <View style={[StyleSheet.absoluteFill, { justifyContent: 'center', marginHorizontal: -8 }]}><View style={{ height: 3, backgroundColor: line }} /></View>
              <View style={{ backgroundColor: match ? c.ink : c.card, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, borderWidth: match ? 0 : 2, borderColor: c.teal }}><Txt k="s" color={match ? 'card' : 'ink'} maxFontSizeMultiplier={1.1}>{label}</Txt></View>
            </View>
            <Side ids={match && [match.b1, match.b2]} />
          </View>
        </View>
      </View>
    </Card>
  );
}

export function Courts({ live, stale }: { live: Live; stale?: string }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
      {Array.from({ length: live.session.courts }, (_, i) => i + 1).map((n) => <CourtCard key={n} court={n} live={live} stale={stale} match={live.matches.find((m) => m.court === n && m.status !== 'done')} />)}
    </View>
  );
}
