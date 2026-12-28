import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';
import { Panda } from '../../components/Panda';
import { ClubCard, SessionCard } from '../../components/rows';
import { Btn, Card, Failed, Head, IconBtn, Loading, Screen, Txt } from '../../components/ui';
import { api } from '../../data';
import { first, useMe, useSessions } from '../../data/hooks';
import { sameDay, time } from '../../lib/format';
import { c } from '../../theme';

export default function Home() {
  const me = useMe();
  const { data: profile } = useQuery({ queryKey: ['profile', me], queryFn: () => api.profile(me) });
  const { data: sessions, isLoading, error, refetch } = useSessions();
  const { data: clubs } = useQuery({ queryKey: ['clubs'], queryFn: api.clubs });
  const { data: alerts } = useQuery({ queryKey: ['alerts'], queryFn: api.alerts, refetchInterval: 60_000 });
  const mine = (sessions ?? []).filter((s) => s.mine || s.host_id === me);
  const today = mine.find((s) => sameDay(s.starts_at, Date.now()));
  const rest = mine.filter((s) => s !== today);
  const myClubs = (clubs ?? []).filter((x) => x.mine);
  const unread = (alerts ?? []).filter((a) => !a.read).length;
  return (
    <Screen title={`Hi${profile ? `, ${first(profile.name)}` : ''}`} subtitle={today ? 'You’re playing today' : 'No games today'}
      right={<IconBtn icon="bell" label={unread ? `Alerts, ${unread} new` : 'Alerts'} count={unread} onPress={() => router.push('/alerts')} />}>
      {isLoading ? <Loading /> : error && !sessions ? <Failed error={error} retry={refetch} /> : (
        <>
          {today ? (
            <Card style={{ backgroundColor: c.teal, borderWidth: 0, padding: 16, minHeight: 176 }}>
              <View style={{ paddingRight: 128 }}><Txt k="tag" color="card">Today, {time(today.starts_at)}</Txt><Txt k="l" color="card">{today.name}</Txt><Txt k="small" color="card">{today.venue.name}</Txt></View>
              <Btn title="Open session" kind="secondary" style={{ marginTop: 16, alignSelf: 'flex-start' }} onPress={() => router.push({ pathname: '/session/[id]', params: { id: today.id } })} />
              <Panda pose="wave" width={136} style={{ position: 'absolute', right: 4, bottom: -12 }} />
            </Card>
          ) : (
            <Card style={{ padding: 16, alignItems: 'center', gap: 12 }}><Panda pose="look" width={110} /><Txt k="m">Nothing on today</Txt><Btn title="Find a game" onPress={() => router.push('/find')} style={{ alignSelf: 'stretch' }} /></Card>
          )}
          {rest.length > 0 && <View style={{ gap: 8 }}><Head title="Coming up" />{rest.map((s) => <SessionCard key={s.id} s={s} me={me} />)}</View>}
          <View style={{ gap: 8 }}>
            <Head title="My clubs" />
            {myClubs.map((x) => <ClubCard key={x.id} x={x} />)}
            <Btn title="Start a club" kind="secondary" onPress={() => router.push('/new-club')} />
          </View>
        </>
      )}
    </Screen>
  );
}
