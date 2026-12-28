import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Panda } from '../../components/Panda';
import { PersonRow } from '../../components/rows';
import { Card, Failed, Loading, Row, Screen, Txt } from '../../components/ui';
import { api } from '../../data';
import { first, useMe } from '../../data/hooks';
import type { RankRow } from '../../data/types';
import { place, plural } from '../../lib/format';
import { c } from '../../theme';

export default function Ranking() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const { data, error, refetch } = useQuery({ queryKey: ['ranking', id], queryFn: () => api.ranking(id) });
  const rate = (r: RankRow) => `${Math.round((r.wins / (r.wins + r.losses)) * 100)}%`;
  const top = data ?? [];
  const Step = ({ r, n, h }: { r: RankRow; n: number; h: number }) => (
    <View accessible accessibilityLabel={`${n}. ${r.name}, ${rate(r)}`} style={{ flex: 1, alignItems: 'center' }}>
      {n === 1 && <Panda pose="cheer" width={92} style={{ marginBottom: -10, zIndex: 1 }} />}
      <View style={{ alignSelf: 'stretch', height: h, borderTopLeftRadius: 16, borderTopRightRadius: 16, alignItems: 'center', paddingTop: 8, backgroundColor: n === 1 ? c.teal : c.card }}>
        <Txt k="xl" color={n === 1 ? 'card' : 'ink'} maxFontSizeMultiplier={1}>{n}</Txt><Txt k="name" color={n === 1 ? 'card' : 'ink'} maxFontSizeMultiplier={1.1}>{r.profile_id === me ? 'You' : first(r.name)}</Txt><Txt k="tag" color={n === 1 ? 'card' : 'ink'} maxFontSizeMultiplier={1.1}>{rate(r)}</Txt>
      </View>
    </View>
  );
  return (
    <Screen title="Club ranking" subtitle="By win rate" back hero={top.length >= 3 ? <Row style={{ alignItems: 'flex-end', marginBottom: -16 }}><Step r={top[1]} n={2} h={124} /><Step r={top[0]} n={1} h={160} /><Step r={top[2]} n={3} h={112} /></Row> : undefined}>
      {!data ? (error ? <Failed error={error} retry={refetch} /> : <Loading />) : (
        <>
          <Card>{(top.length >= 3 ? top.slice(3) : top).map((r, i) => { const n = i + (top.length >= 3 ? 4 : 1); return <PersonRow key={r.profile_id} id={r.profile_id} me={r.profile_id === me} name={r.name} note={`${n}${place(n)}. ${plural(r.wins, 'win')}, ${plural(r.losses, 'loss', 'losses')}`} end={rate(r)} />; })}</Card>
          <Txt k="small" color="inkSoft">Play 10 games in this club to join the ranking.</Txt>
        </>
      )}
    </Screen>
  );
}
