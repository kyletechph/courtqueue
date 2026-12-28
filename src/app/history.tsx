import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { Card, Failed, Head, Loading, Row, Screen, Tag, Tile, Txt } from '../components/ui';
import { api } from '../data';
import { first, useMe } from '../data/hooks';
import { ago, plural } from '../lib/format';
import { c } from '../theme';

export default function History() {
  const me = useMe();
  const { data: h, error, refetch } = useQuery({ queryKey: ['history', me], queryFn: () => api.history(me) });
  const { data: mates } = useQuery({ queryKey: ['teammates'], queryFn: api.teammates });
  if (!h) return <Screen title="Your games" back>{error ? <Failed error={error} retry={refetch} /> : <Loading />}</Screen>;
  const wins = h.filter((x) => x.won).length;
  const best = mates?.filter((m) => m.games >= 2).sort((a, b) => b.wins - a.wins)[0];
  return (
    <Screen title="Your games" subtitle={best ? `Best partner: ${first(best.name)}, ${plural(best.wins, 'win')} in ${plural(best.games, 'game')}` : undefined} back
      hero={<>
        <Row gap={16}><Tile label="Wins" value={wins} /><Tile label="Losses" value={h.length - wins} /></Row>
        {h.length > 0 && h.length <= 40 && <Row gap={4}>{h.map((x, i) => <View key={i} style={{ flex: 1, height: 16, borderRadius: 4, borderWidth: 2, borderColor: c.card, backgroundColor: i < wins ? c.card : 'transparent' }} />)}</Row>}
      </>}>
      <Head title="Past scores" note={plural(h.length, 'game')} />
      {h.length === 0 && <Card style={{ padding: 16 }}><Txt>Your first score shows up here.</Txt></Card>}
      {h.map((x) => (
        <Card key={x.match.id} style={{ padding: 16 }}><Row gap={12}>
          <View style={{ flex: 1 }}><Txt k="name">With {x.partner}</Txt><Txt k="small">vs {first(x.opponents[0])} and {first(x.opponents[1])}</Txt><Txt k="small" color="inkSoft">{x.session}, {ago(x.match.ended_at!)}</Txt></View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}><Txt k="l">{x.mine}–{x.theirs}</Txt><Tag kind={x.won ? 'Won' : 'Lost'} /></View></Row></Card>
      ))}
    </Screen>
  );
}
