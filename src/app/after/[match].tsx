import { router, useLocalSearchParams } from 'expo-router';
import { useLayoutEffect } from 'react';
import { CourtCard } from '../../components/Court';
import { Panda } from '../../components/Panda';
import { sideTag } from '../../components/rows';
import { Btn, Card, Loading, Row, Screen, Tag, Tile, Txt } from '../../components/ui';
import { first, myEntry, myMatch, teams, useLive, useMe } from '../../data/hooks';
import { upcoming } from '../../queue/estimate';

export default function After() {
  const { match, session } = useLocalSearchParams<{ match: string; session: string }>();
  const me = useMe();
  const { data: live } = useLive(session);
  const m = live?.matches.find((x) => x.id === match);
  useLayoutEffect(() => { if (live && !m) router.replace('/queue'); }, [live, m]);
  if (!live || !m || m.status !== 'done') return <Screen title="Saving…"><Loading /></Screen>;

  const t = teams(m, me);
  const [us, them] = t.mineIsA ? [m.score_a!, m.score_b!] : [m.score_b!, m.score_a!];
  const won = us > them;
  const n = (id: string | null) => first(live.names[id ?? '']);
  const entry = myEntry(live, me);
  const next = myMatch(live, me);
  const g = entry && upcoming(live).find((x) => x.a.id === entry.id || x.b?.id === entry.id);
  const foe = g?.b ? (g.a.id === entry!.id ? g.b : g.a) : null;
  const other = live.matches.find((x) => x.status !== 'done' && x.court !== m.court);
  const headline = next ? `You’re up again on Court ${next.court}` : foe ? `Next: ${n(foe.player1)} and ${n(foe.player2)}`
    : entry && !entry.player2 ? 'Waiting for a new partner'
    : live.session.format === 'winners_losers' && other ? `Waiting for a ${won ? 'winner' : 'loser'} from Court ${other.court}` : 'You’re back in line';
  return (
    <Screen title={won ? 'You won!' : 'Good game'} subtitle={`Court ${m.court}, score saved`} right={<Panda pose={won ? 'cheer' : 'wave'} width={72} />}
      hero={<Row gap={16}><Tile label={`You and ${n(t.partner)}`} value={us} /><Tile label={`${n(t.them[0])} and ${n(t.them[1])}`} value={them} /></Row>}
      foot={<Btn title="See the queue" onPress={() => router.dismissTo('/queue')} />}>
      <Card style={{ padding: 16, gap: 8 }}>
        <Row between><Txt k="s">What’s next</Txt>{entry && live.session.format === 'winners_losers' ? <Tag kind={sideTag[entry.side]} /> : null}</Row>
        <Txt k="l">{headline}</Txt>
        {!next && g ? <Txt>About {g.minutes} min. Grab some water.</Txt> : null}
      </Card>
      {other && !next ? <CourtCard court={other.court} match={other} live={live} /> : null}
    </Screen>
  );
}
