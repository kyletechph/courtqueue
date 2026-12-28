import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Btn, Card, Chip, Failed, Head, Loading, Row, Screen, TabBar, Tile, Toggle, Txt } from '../../components/ui';
import { api } from '../../data';
import { ask, first, players4, useAct, useLive, useMe } from '../../data/hooks';
import type { Match } from '../../data/types';
import { ago, formats, peso } from '../../lib/format';
import { minutesLeft } from '../../queue/estimate';

const tabs = ['Courts', 'Players', 'Check-in', 'Format'] as const;

export default function Host() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const { data: live, error, refetch } = useLive(id);
  const [tab, setTab] = useState<(typeof tabs)[number]>('Courts');
  const [missing, setMissing] = useState<string | null>(null);
  const start = useAct(api.startMatch);
  const pause = useAct(api.setPaused);
  const remove = useAct(api.removePlayer);
  const paid = useAct(api.setPaid);
  const format = useAct(api.setFormat);
  const noShow = useAct(api.noShow, () => setMissing(null));
  if (!live) return <Screen title="Host controls" back>{error ? <Failed error={error} retry={refetch} /> : <Loading />}</Screen>;
  const s = live.session;
  if (s.host_id !== me) return <Screen title="Host controls" back><Card style={{ padding: 16 }}><Txt>Only the host can open this page.</Txt></Card></Screen>;

  const n = (p: string) => live.names[p] ?? 'Player';
  const joined = live.players.filter((p) => p.status === 'going' || p.status === 'here').sort((a, b) => n(a.profile_id).localeCompare(n(b.profile_id)));
  const here = joined.filter((p) => p.status === 'here');
  const paidCount = joined.filter((p) => p.paid).length;
  const done = live.matches.filter((m) => m.status === 'done').slice(-5).reverse();
  const score = (m: Match) => router.push({ pathname: '/score/[match]', params: { match: m.id, session: id } });
  const where = (p: string) => {
    const m = live.matches.find((x) => x.status !== 'done' && players4(x).includes(p));
    if (m) return `${m.status === 'called' ? 'Called to' : 'Playing on'} Court ${m.court}`;
    const row = live.players.find((x) => x.profile_id === p);
    if (row?.status !== 'here') return 'Not here yet';
    if (row.paused) return 'On a break';
    const e = live.entries.find((x) => x.player1 === p || x.player2 === p);
    return e?.player2 ? { new: 'New, in line', winners: 'Winners side', losers: 'Losers side' }[e.side] : 'Needs a partner';
  };

  return (
    <Screen title="Host controls" subtitle={`${s.name}, ${here.length} here`} back tabs={<TabBar items={tabs} value={tab} onChange={setTab} />}
      hero={tab === 'Check-in' ? <><Row gap={16}><Tile label="Here" value={here.length} unit={`of ${joined.length}`} /><Tile label="Paid" value={paidCount} unit={`of ${joined.length}`} /></Row>{s.fee ? <Txt k="name" color="card">{peso(paidCount * s.fee)} of {peso(joined.length * s.fee)} collected</Txt> : null}</> : undefined}>
      {tab === 'Courts' && (
        <>
          {Array.from({ length: s.courts }, (_, i) => i + 1).map((court) => {
            const m = live.matches.find((x) => x.court === court && x.status !== 'done');
            return (
              <Card key={court} style={{ padding: 16, gap: 16 }}>
                <Row between><Txt k="m">Court {court}</Txt><Txt k="tag">{!m ? 'Free, waiting for pairs' : m.status === 'called' ? `Called, ${m.on_my_way.length} of 4 on the way` : `${minutesLeft(m, s.minutes_per_game)} min left`}</Txt></Row>
                {m && (
                  <>
                    <Row between><View style={{ flex: 1 }}><Txt k="name">{n(m.a1)}</Txt><Txt k="name">{n(m.a2)}</Txt></View><Txt k="m">vs</Txt><View style={{ flex: 1, alignItems: 'flex-end' }}><Txt k="name" style={{ textAlign: 'right' }}>{n(m.b1)}</Txt><Txt k="name" style={{ textAlign: 'right' }}>{n(m.b2)}</Txt></View></Row>
                    {m.status === 'called' ? (
                      <>
                        <Btn title="Start match" kind="live" busy={start.busy} onPress={() => start.run(m.id)} />
                        {missing === m.id ? (
                          <View style={{ gap: 8 }}><Txt k="tag">Who’s missing? They go on a break, the others keep their places.</Txt><Row style={{ flexWrap: 'wrap' }}>{players4(m).map((p) => <Chip key={p} label={first(n(p))} onPress={() => noShow.run(m.id, p)} />)}<Chip label="Cancel" onPress={() => setMissing(null)} /></Row></View>
                        ) : <Btn title="Someone’s missing" kind="secondary" onPress={() => setMissing(m.id)} />}
                      </>
                    ) : <Btn title="Enter the score" onPress={() => score(m)} />}
                  </>
                )}
              </Card>
            );
          })}
          {done.length > 0 && <View style={{ gap: 8 }}><Head title="Last games" />{done.map((m) => (
            <Card key={m.id} style={{ padding: 16 }}><Row><View style={{ flex: 1 }}><Txt k="small" color="inkSoft">Court {m.court}, {ago(m.ended_at!)}</Txt><Txt k="name">{first(n(m.a1))}, {first(n(m.a2))} {m.score_a}–{m.score_b} {first(n(m.b1))}, {first(n(m.b2))}</Txt></View><Btn small kind="secondary" title="Edit score" onPress={() => score(m)} /></Row></Card>
          ))}</View>}
        </>
      )}
      {tab === 'Players' && (
        <Card>{joined.map((p) => {
          const busy = live.matches.some((m) => m.status !== 'done' && players4(m).includes(p.profile_id));
          return (
            <Row key={p.profile_id} style={{ paddingHorizontal: 16, paddingVertical: 8, flexWrap: 'wrap' }}>
              <View style={{ flex: 1, minWidth: 130 }}><Txt k="name">{n(p.profile_id)}</Txt><Txt k="small" color="inkSoft">{where(p.profile_id)}</Txt></View>
              {p.status === 'here' && !busy && <Btn small kind="secondary" title={p.paused ? 'Resume' : 'Pause'} onPress={() => pause.run(id, p.profile_id, !p.paused)} />}
              {!busy && <Btn small kind="secondary" title="Remove" onPress={() => ask(`Remove ${n(p.profile_id)}?`, 'Their spot opens up for the waitlist.', 'Remove', () => remove.run(id, p.profile_id))} />}
            </Row>
          );
        })}</Card>
      )}
      {tab === 'Check-in' && <Card>{joined.map((p) => (
        <Row key={p.profile_id} style={{ paddingHorizontal: 16, paddingVertical: 8 }}><View style={{ flex: 1 }}><Txt k="name">{n(p.profile_id)}</Txt><Txt k="small" color="inkSoft">{p.status === 'here' ? 'Here' : 'Not here yet'}</Txt></View><Toggle on={p.paid} yes="Paid" no="Not paid" label={`${n(p.profile_id)} paid`} onPress={() => paid.run(id, p.profile_id, !p.paid)} /></Row>
      ))}</Card>}
      {tab === 'Format' && (
        <View style={{ gap: 8 }}>
          <Txt>A new format starts with the next score you save.</Txt>
          {formats.map((f) => <Card key={f.id} label={f.title} onPress={() => format.run(id, f.id)} style={{ padding: 16, borderWidth: s.format === f.id ? 3 : 1, ...(s.format === f.id && { borderColor: '#0B6E69', backgroundColor: '#D9EBE9' }) }}><Txt k="s">{f.title}{s.format === f.id ? ' (on now)' : ''}</Txt><Txt k="small">{f.about}</Txt></Card>)}
        </View>
      )}
    </Screen>
  );
}
