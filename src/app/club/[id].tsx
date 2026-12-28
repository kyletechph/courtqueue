import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { PersonRow, SessionCard } from '../../components/rows';
import { Badge, Btn, Card, Fact, Failed, Head, Loading, Screen, Txt } from '../../components/ui';
import { api } from '../../data';
import { useAct, useMe } from '../../data/hooks';
import { plural, sportName } from '../../lib/format';

export default function ClubScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const [all, setAll] = useState(false);
  const { data: x, error, refetch } = useQuery({ queryKey: ['club', id], queryFn: () => api.club(id) });
  const join = useAct(api.joinClub);
  if (!x) return <Screen title="Club" back>{error ? <Failed error={error} retry={refetch} /> : <Loading />}</Screen>;
  const hosts = x.people.filter((p) => p.role === 'host').map((p) => p.name);
  return (
    <Screen title={x.name} subtitle={`${sportName[x.sport]} doubles club`} back
      foot={x.mine === 'host' ? <Btn title="New session" onPress={() => router.push({ pathname: '/create', params: { club: id } })} /> : x.mine ? <Btn title="See the ranking" kind="secondary" onPress={() => router.push({ pathname: '/ranking/[id]', params: { id } })} /> : <Btn title="Join club" busy={join.busy} onPress={() => join.run(id)} />}>
      <Card style={{ paddingVertical: 8 }}><Fact icon="pin" text={`${x.venue.name}, ${x.venue.area}`} /><Fact icon="court" text={plural(x.venue.courts, 'court')} />{hosts.length ? <Fact icon="players" text={`Hosted by ${hosts.join(', ')}`} /> : null}</Card>
      <View style={{ gap: 8 }}><Head title="Next sessions" />{x.sessions.length ? x.sessions.map((s) => <SessionCard key={s.id} s={s} me={me} />) : <Card style={{ padding: 16 }}><Txt>No sessions planned yet.</Txt></Card>}</View>
      <View style={{ gap: 8 }}>
        <Head title="Members" note={plural(x.members, 'person', 'people')} />
        {all ? <Card>{x.people.map((p) => <PersonRow key={p.id} id={p.id} me={p.id === me} name={p.name} note={`Level ${p.level}`} end={p.role === 'host' ? 'Host' : undefined} />)}</Card> : (
          <Card style={{ padding: 16, gap: 12 }}><View style={{ flexDirection: 'row', paddingLeft: 8 }}>{x.people.slice(0, 6).map((p) => <View key={p.id} style={{ marginLeft: -8 }}><Badge name={p.name} /></View>)}</View><Btn title="See everyone" kind="secondary" onPress={() => setAll(true)} /></Card>
        )}
      </View>
    </Screen>
  );
}
