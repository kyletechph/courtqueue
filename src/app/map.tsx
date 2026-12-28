import { useQuery } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { CourtMap } from '../components/CourtMap';
import { SessionCard } from '../components/rows';
import { Btn, Card, Chip, Failed, Loading, Row, Screen, Txt } from '../components/ui';
import { api } from '../data';
import { useMe, useSessions } from '../data/hooks';
import type { Sport } from '../data/types';
import { plural, sportName } from '../lib/format';

export default function MapScreen() {
  const p = useLocalSearchParams<{ venue?: string }>();
  const me = useMe();
  const [sport, setSport] = useState<Sport | null>(p.venue ? null : 'pickleball');
  const [picked, setPicked] = useState<string | null>(p.venue ?? null);
  const { data, error, refetch } = useQuery({ queryKey: ['venues'], queryFn: api.venues });
  const { data: sessions } = useSessions();
  const venues = (data ?? []).filter((v) => !sport || v.sports.includes(sport));
  const v = venues.find((x) => x.id === picked);
  const next = v && (sessions ?? []).find((s) => s.venue.id === v.id);
  return (
    <Screen title={sport ? `${sportName[sport]} courts` : 'All courts'} subtitle={plural(venues.length, 'place')} back scroll={false}
      foot={v ? (
        <>
          <View><Txt k="m">{v.name}</Txt><Txt k="small" color="inkSoft">{v.area}, {plural(v.courts, 'court')}</Txt></View>
          {next ? <SessionCard s={next} me={me} /> : <Card style={{ padding: 12 }}><Txt k="small">No games planned here yet.</Txt></Card>}
          <Btn title="Directions" kind="secondary" onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${v.lat},${v.lng}`)} />
        </>
      ) : <Txt>Tap a court to see its next game.</Txt>}>
      <Row style={{ padding: 8, flexWrap: 'wrap' }}>{(['pickleball', 'badminton'] as const).map((s) => <Chip key={s} label={sportName[s]} on={sport === s} onPress={() => { setSport(sport === s ? null : s); setPicked(null); }} />)}<Chip label="List" onPress={() => router.back()} /></Row>
      {data ? <CourtMap venues={venues} picked={picked} onPick={setPicked} /> : error ? <Failed error={error} retry={refetch} /> : <Loading />}
    </Screen>
  );
}
