import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Icon } from '../../components/Icon';
import { ClubCard, GameCard, PersonRow } from '../../components/rows';
import { Card, Chip, Failed, Field, Head, IconBtn, Loading, Row, Screen, TabBar, Txt } from '../../components/ui';
import { api } from '../../data';
import { useSessions } from '../../data/hooks';
import type { Sport } from '../../data/types';
import { day, dayNumber, plural, sameDay, sportName, time } from '../../lib/format';
import { c } from '../../theme';

const tabs = ['Games', 'Clubs', 'Venues', 'People'] as const;

export default function Find() {
  const [tab, setTab] = useState<(typeof tabs)[number]>('Games');
  const [q, setQ] = useState('');
  const [searching, setSearching] = useState(false);
  const [sport, setSport] = useState<Sport | null>(null);
  const [date, setDate] = useState(() => new Date().toDateString());
  const sessions = useSessions();
  const clubs = useQuery({ queryKey: ['clubs'], queryFn: api.clubs });
  const venues = useQuery({ queryKey: ['venues'], queryFn: api.venues });
  const people = useQuery({ queryKey: ['teammates'], queryFn: api.teammates });
  const has = (...xs: string[]) => xs.join(' ').toLowerCase().includes(q.trim().toLowerCase());
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; });

  const games = (sessions.data ?? []).filter((s) => (q ? true : sameDay(s.starts_at, date)) && (!sport || s.club.sport === sport) && has(s.name, s.club.name, s.venue.name));
  const groups = [...new Set(games.map((s) => `${day(s.starts_at)} ${time(s.starts_at)}`))];
  const active = { Games: sessions, Clubs: clubs, Venues: venues, People: people }[tab];
  const Empty = ({ text }: { text: string }) => <Card style={{ padding: 16 }}><Txt>{text}</Txt></Card>;
  const sports = <Row style={{ flexWrap: 'wrap' }}>{(['badminton', 'pickleball'] as const).map((s) => <Chip key={s} label={sportName[s]} on={sport === s} onPress={() => setSport(sport === s ? null : s)} />)}</Row>;

  return (
    <Screen title={{ Games: 'Find a game', Clubs: 'Find a club', Venues: 'Find a venue', People: 'Find players' }[tab]} subtitle={tab === 'People' ? 'People you’ve played with' : undefined}
      right={<Row>{tab === 'Venues' && <IconBtn icon="pin" text="Map" label="Open the map" onPress={() => router.push('/map')} />}<IconBtn icon="find" label="Search" onPress={() => { setSearching(!searching); setQ(''); }} /></Row>}
      tabs={<TabBar items={tabs} value={tab} onChange={setTab} />}>
      {searching && <Field label="Search" placeholder="Name, club or place" value={q} onChangeText={setQ} autoFocus autoCorrect={false} />}
      {active.isLoading ? <Loading /> : active.error && !active.data ? <Failed error={active.error} retry={active.refetch} /> : tab === 'Games' ? (
        <>
          {!q && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
              {days.map((d) => {
                const on = d.toDateString() === date;
                const iso = d.toISOString();
                return (
                  <Pressable key={iso} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={d.toDateString()} onPress={() => setDate(d.toDateString())}
                    style={{ width: 56, paddingVertical: 8, borderRadius: 8, alignItems: 'center', borderWidth: 1, borderColor: on ? c.ink : c.line, backgroundColor: on ? c.ink : c.card }}>
                    <Txt k="tag" color={on ? 'card' : 'ink'}>{day(iso)}</Txt><Txt k="m" color={on ? 'card' : 'ink'}>{dayNumber(iso)}</Txt>
                    <View style={{ width: 24, height: 4, borderRadius: 2, backgroundColor: on ? c.card : 'transparent' }} />
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
          {sports}
          {groups.length ? groups.map((g) => {
            const list = games.filter((s) => `${day(s.starts_at)} ${time(s.starts_at)}` === g);
            return <View key={g} style={{ gap: 8 }}><Head title={q ? g : time(list[0].starts_at)} note={plural(list.length, 'game')} />{list.map((s) => <GameCard key={s.id} s={s} />)}</View>;
          }) : <Empty text={q ? 'No games match that.' : 'No games this day. Try another one.'} />}
        </>
      ) : tab === 'Clubs' ? (
        <>{sports}<View style={{ gap: 8 }}>{(clubs.data ?? []).filter((x) => (!sport || x.sport === sport) && has(x.name, x.venue.name)).map((x) => <ClubCard key={x.id} x={x} />)}</View></>
      ) : tab === 'Venues' ? (
        <View style={{ gap: 8 }}>
          {(venues.data ?? []).filter((v) => has(v.name, v.area)).map((v) => {
            const n = (sessions.data ?? []).filter((s) => s.venue.id === v.id).length;
            return (
              <Card key={v.id} label={v.name} onPress={() => router.push({ pathname: '/map', params: { venue: v.id } })} style={{ padding: 16 }}>
                <Row gap={16}>
                  <View style={{ width: 68, height: 72, borderRadius: 8, backgroundColor: c.teal, alignItems: 'center', justifyContent: 'center' }}><Txt k="l" color="card" maxFontSizeMultiplier={1}>{v.courts}</Txt><Txt k="tag" color="card" maxFontSizeMultiplier={1}>courts</Txt></View>
                  <View style={{ flex: 1 }}><Txt k="s">{v.name}</Txt><Txt k="small" color="inkSoft">{v.area}, {v.sports.map((s) => sportName[s].toLowerCase()).join(' and ')}</Txt><Txt k="small">{n ? `${plural(n, 'game')} coming up` : 'No games yet'}</Txt></View>
                  <Icon name="next" />
                </Row>
              </Card>
            );
          })}
        </View>
      ) : people.data?.length ? (
        <Card style={{ paddingVertical: 8 }}>{people.data.filter((p) => has(p.name)).map((p) => <PersonRow key={p.id} id={p.id} name={p.name} note={`Level ${p.level}, ${plural(p.games, 'game')} together`} />)}</Card>
      ) : <Empty text="Play a game and your partners show up here." />}
    </Screen>
  );
}
