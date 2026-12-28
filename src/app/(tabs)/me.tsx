import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Icon, IconName } from '../../components/Icon';
import { Badge, Btn, Card, Failed, Loading, Row, Screen, Tile, Txt } from '../../components/ui';
import { api } from '../../data';
import { ask, useAct, useMe } from '../../data/hooks';
import { plural } from '../../lib/format';
import { c } from '../../theme';

export default function Me() {
  const me = useMe();
  const { data: p, error, refetch } = useQuery({ queryKey: ['profile', me], queryFn: () => api.profile(me) });
  const { data: st } = useQuery({ queryKey: ['stats', me], queryFn: () => api.stats(me) });
  const { data: clubs } = useQuery({ queryKey: ['clubs'], queryFn: api.clubs });
  const out = useAct(api.signOut);
  const games = (st?.wins ?? 0) + (st?.losses ?? 0);
  const mine = (clubs ?? []).filter((x) => x.mine);
  const Link = ({ icon, title, note, go }: { icon: IconName; title: string; note?: string; go: () => void }) => (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={go} style={({ pressed }) => ({ paddingHorizontal: 16, minHeight: 56, justifyContent: 'center', backgroundColor: pressed ? c.tint : c.card })}>
      <Row gap={16}><Icon name={icon} color="teal" /><Txt k="name" style={{ flex: 1 }}>{title}</Txt>{note ? <Txt k="small" color="inkSoft">{note}</Txt> : null}<Icon name="next" /></Row>
    </Pressable>
  );
  if (!p) return <Screen title="Me">{error ? <Failed error={error} retry={refetch} /> : <Loading />}</Screen>;
  return (
    <Screen title={p.name} subtitle={p.days.length ? `Usually free ${p.days.join(', ')}` : 'Add your free days'} right={<Badge name={p.name} size={56} />}
      hero={<Row gap={16}><Tile label="Level" value={p.level} unit="of 5" /><Tile label="Win rate" value={games ? Math.round((st!.wins / games) * 100) : '–'} unit={games ? '%' : ''} /></Row>}>
      <Btn title="Edit profile" kind="secondary" onPress={() => router.push('/edit-profile')} />
      <Card style={{ paddingVertical: 8 }}>
        <Link icon="history" title="Match history" note={plural(games, 'game')} go={() => router.push('/history')} />
        {mine.map((x) => <Link key={x.id} icon="players" title={`${x.name} ranking`} go={() => router.push({ pathname: '/ranking/[id]', params: { id: x.id } })} />)}
        <Link icon="bell" title="Alerts" go={() => router.push('/alerts')} />
      </Card>
      <View><Btn title="Sign out" kind="secondary" busy={out.busy} onPress={() => ask('Sign out?', 'You will stop getting "Your turn" alerts on this phone.', 'Sign out', () => out.run())} /></View>
    </Screen>
  );
}
