import { router } from 'expo-router';
import { View } from 'react-native';
import { Courts } from '../../components/Court';
import { Icon } from '../../components/Icon';
import { Panda, Pose } from '../../components/Panda';
import { PairRow } from '../../components/rows';
import { Btn, Card, Failed, Head, Loading, Note, Row, Screen, Tag, Tile, Txt } from '../../components/ui';
import { api } from '../../data';
import { first, myEntry, myMatch, teams, useAct, useCurrentSession, useLive, useMe, useOnline } from '../../data/hooks';
import { place, plural, time } from '../../lib/format';
import { upcoming } from '../../queue/estimate';
import { c } from '../../theme';

function Hero({ pose, title, text, children }: { pose: Pose; title: string; text: string; children?: React.ReactNode }) {
  return <><Row gap={8}><View style={{ flex: 1, gap: 8 }}><Txt k="xl" color="card">{title}</Txt><Txt color="card">{text}</Txt></View><Panda pose={pose} width={116} /></Row>{children}</>;
}

export default function Queue() {
  const me = useMe();
  const { current, isLoading } = useCurrentSession();
  const { data: live, error, refetch } = useLive(current?.id);
  const online = useOnline();
  const checkIn = useAct(api.checkIn);
  const pause = useAct(api.setPaused);

  if (!current) {
    return <Screen title="Live queue" hero={isLoading ? null : <Hero pose="look" title="No game on" text="Join a session. Your place in line shows up here."><Btn title="Find a game" kind="secondary" onPress={() => router.push('/find')} /></Hero>}>{isLoading ? <Loading /> : null}</Screen>;
  }
  if (!live) return <Screen title={current.name} subtitle={current.venue.name}>{error ? <Failed error={error} retry={refetch} /> : <Loading />}</Screen>;

  const mine = live.players.find((p) => p.profile_id === me);
  const entry = myEntry(live, me);
  const match = myMatch(live, me);
  const games = upcoming(live);
  const line = live.entries.filter((e) => e.state === 'waiting' && e.player2);
  const solos = live.entries.filter((e) => e.state === 'waiting' && !e.player2);
  // Places follow the games as they will be called, so 3rd really plays third.
  const order = games.flatMap((g) => (g.b ? [g.a, g.b] : [g.a]));
  const myPlace = entry ? order.findIndex((e) => e.id === entry.id) + 1 : 0;
  const myGame = entry && games.find((g) => g.a.id === entry.id || g.b?.id === entry.id);
  const them = myGame?.b ? (myGame.a.id === entry!.id ? myGame.b : myGame.a) : null;
  const n = (id: string | null) => first(live.names[id ?? '']);
  const stale = online ? undefined : time(live.fetchedAt);
  const waitText = them && myGame ? `You’ll play ${n(them.player1)} and ${n(them.player2)} on Court ${myGame.court}`
    : entry?.side === 'winners' ? 'Waiting for a pair from the winners side' : entry?.side === 'losers' ? 'Waiting for a pair from the losers side' : 'Waiting for one more pair';

  const hero = match ? (() => {
    const t = teams(match, me);
    return (
      <Hero pose="go" title={`You’re on Court ${match.court}`} text={`With ${n(t.partner)}, against ${n(t.them[0])} and ${n(t.them[1])}`}>
        <Btn title="Enter the score" kind="live" big onPress={() => router.push({ pathname: '/score/[match]', params: { match: match.id, session: live.session.id } })} />
      </Hero>
    );
  })() : mine?.status !== 'here' ? (
    <Hero pose="wave" title={line.length || live.matches.some((m) => m.status !== 'done') ? 'Ready to play?' : 'No one in line yet'} text={line.length ? 'At the court? Tap to join the line.' : 'Tap in and you’ll play first.'}>
      <Btn title="I’m here" kind="live" big busy={checkIn.busy} onPress={() => checkIn.run(live.session.id)} />
    </Hero>
  ) : mine.paused ? (
    <Hero pose="rest" title="You’re on a break" text="We won’t call you yet."><Btn title="I’m back" kind="live" big busy={pause.busy} onPress={() => pause.run(live.session.id, me, false)} /></Hero>
  ) : !entry?.player2 ? (
    <Hero pose="look" title="Finding a partner" text="You’ll pair up with the next player who taps in." />
  ) : (
    <>
      <Row gap={16}>
        <Tile label={stale ? `Place at ${stale}` : 'Your place'} value={myPlace} unit={place(myPlace)} />
        <Tile label={stale ? `Wait at ${stale}` : 'Est. wait'} value={myGame?.minutes ?? '?'} unit="min" />
      </Row>
      <Row style={{ backgroundColor: c.teal, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 8 }}><Icon name="court" color="card" /><Txt k="name" color="card" style={{ flex: 1 }}>{waitText}</Txt></Row>
    </>
  );

  return (
    <Screen title={live.session.name} subtitle={live.session.venue.name} hero={hero}>
      {!online && <Note dark icon="offline" title="No connection" text={`Showing the line from ${stale}. Still trying.`}><Btn title="Try again" kind="secondary" onPress={() => refetch()} /></Note>}
      <Courts live={live} stale={stale} />
      <View style={{ gap: 8 }}>
        <Head title="Waiting line" note={`${plural(line.length, 'pair')}${solos.length ? `, ${solos.length} solo` : ''}`} />
        {mine?.paused && <Card style={{ padding: 16 }}><Row between><Txt k="name">You</Txt><Tag kind="Paused" /></Row></Card>}
        {games.length === 0 && solos.length === 0 && <Card style={{ padding: 16 }}><Txt>Names show up here as players tap in.</Txt></Card>}
        {games.map((g) => {
          const isMine = entry && (g.a.id === entry.id || g.b?.id === entry.id);
          const why = g.a.side === 'winners' ? 'Needs a winner' : g.a.side === 'losers' ? 'Needs a loser' : 'Needs 1 more pair';
          return (
            <Card key={g.a.id}>
              <Row between style={{ paddingHorizontal: 16, paddingVertical: 8 }}><Txt k="s">{!g.b ? 'After that' : `${isMine ? 'Your match on' : 'Next on'} Court ${g.court}`}</Txt><Txt k="small" color="inkSoft">{g.b ? `${g.minutes} min` : why}</Txt></Row>
              {[g.a, g.b].map((e) => e && <PairRow key={e.id} e={e} live={live} me={me} place={order.indexOf(e) + 1} />)}
            </Card>
          );
        })}
        {solos.map((e) => <Card key={e.id}><PairRow e={e} live={live} me={me} place="–" /></Card>)}
      </View>
      {mine?.status === 'here' && !mine.paused && !match && <Btn title="Take a break" kind="secondary" busy={pause.busy} onPress={() => pause.run(live.session.id, me, true)} />}
      {api.demo && <Txt k="small" color="inkSoft" style={{ textAlign: 'center' }}>Demo: other games finish in seconds, so waits are shorter than shown.</Txt>}
    </Screen>
  );
}
