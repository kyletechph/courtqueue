import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Panda } from '../../components/Panda';
import { Badge, Btn, Card, Chip, Fact, Failed, Head, Loading, Row, Screen, Tag, Tile, Txt } from '../../components/ui';
import { api } from '../../data';
import { first, say, useAct, useMe, useSessions } from '../../data/hooks';
import { plural } from '../../lib/format';
import { c } from '../../theme';

export default function Player() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const [picking, setPicking] = useState(false);
  const { data: p, error, refetch } = useQuery({ queryKey: ['profile', id], queryFn: () => api.profile(id) });
  const { data: st } = useQuery({ queryKey: ['stats', id], queryFn: () => api.stats(id) });
  const { data: mates } = useQuery({ queryKey: ['teammates'], queryFn: api.teammates });
  const { data: h } = useQuery({ queryKey: ['history', me], queryFn: () => api.history(me) });
  const { data: sessions } = useSessions();
  const invite = useAct(api.invite, () => { setPicking(false); say('Invite sent', `${first(p?.name)} will get an alert.`); });
  if (!p) return <Screen title="Player" back>{error ? <Failed error={error} retry={refetch} /> : <Loading />}</Screen>;
  const mate = mates?.find((x) => x.id === id);
  const together = (h ?? []).filter((x) => [x.match.a1, x.match.a2, x.match.b1, x.match.b2].includes(id)).slice(0, 4);
  const mine = (sessions ?? []).filter((s) => s.mine || s.host_id === me);
  return (
    <Screen title={p.name} subtitle={`Level ${p.level}`} back right={<Badge name={p.name} size={56} />}
      hero={p.show_record && st ? <Row gap={16}><Tile label="Wins" value={st.wins} /><Tile label="Losses" value={st.losses} /></Row> : undefined}
      foot={<Btn title={picking ? 'Not now' : 'Invite to play'} kind={picking ? 'secondary' : 'primary'} onPress={() => (mine.length ? setPicking(!picking) : say('Join a session first', 'Then you can invite players to it.'))} />}>
      {picking && <Card style={{ padding: 16, gap: 8 }}><Txt k="name">Invite {first(p.name)} to which session?</Txt><Row style={{ flexWrap: 'wrap' }}>{mine.map((s) => <Chip key={s.id} label={s.name} onPress={() => invite.run(s.id, id)} />)}</Row></Card>}
      {mate ? <View style={{ backgroundColor: c.tint, borderRadius: 16, padding: 8, paddingHorizontal: 16 }}><Row gap={16}><Panda pose="cheer" width={88} /><View style={{ flex: 1 }}><Txt k="m">You and {first(p.name)}</Txt><Txt k="name">{plural(mate.wins, 'win')} in {plural(mate.games, 'game')} together</Txt></View></Row></View> : null}
      <Card style={{ paddingVertical: 8 }}>
        <Fact icon="court" text={p.side === 'either' ? 'Plays either side' : `Plays the ${p.side} side`} />
        <Fact icon="calendar" text={p.days.length ? `Usually free ${p.days.join(', ')}` : 'No usual days yet'} />
        {!p.show_record && <Fact icon="lock" text="Keeps their record private" />}
      </Card>
      {together.length > 0 && <View style={{ gap: 8 }}><Head title="Games you shared" />{together.map((x) => <Card key={x.match.id} style={{ padding: 16 }}><Row between><Txt k="l">{x.mine}–{x.theirs}</Txt><Tag kind={x.won ? 'Won' : 'Lost'} /></Row><Txt k="small">With {x.partner}, vs {first(x.opponents[0])} and {first(x.opponents[1])}</Txt></Card>)}</View>}
    </Screen>
  );
}
