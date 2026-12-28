import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, ScrollViewInstance, TextInput, View } from 'react-native';
import { Courts } from '../../components/Court';
import { Icon } from '../../components/Icon';
import { Panda } from '../../components/Panda';
import { PersonRow } from '../../components/rows';
import { Btn, Card, Fact, Failed, Head, Loading, Row, Screen, TabBar, Tag, Txt } from '../../components/ui';
import { api } from '../../data';
import { ask, first, useAct, useLive, useMe } from '../../data/hooks';
import type { Live } from '../../data/types';
import { ago, formats, longDay, peso, place, plural, time } from '../../lib/format';
import { c, t } from '../../theme';

const tabs = ['Details', 'Players', 'Matches', 'Chat'] as const;
type Tab = (typeof tabs)[number];

export default function SessionScreen() {
  const p = useLocalSearchParams<{ id: string; tab?: Tab }>();
  const [tab, setTab] = useState<Tab>(p.tab && tabs.includes(p.tab) ? p.tab : 'Details');
  const me = useMe();
  const { data: live, error, refetch } = useLive(p.id);
  const join = useAct(api.joinSession);
  const leave = useAct(api.leaveSession);
  const checkIn = useAct(api.checkIn, () => router.navigate('/queue'));
  if (!live) return <Screen title="Session" back>{error ? <Failed error={error} retry={refetch} /> : <Loading />}</Screen>;

  const s = live.session;
  const host = s.host_id === me;
  const left = Math.max(0, s.player_limit - s.going);
  const now = Date.now();
  const soon = Date.parse(s.starts_at) - now < 2 * 3600_000 && Date.parse(s.ends_at) > now;
  const inside = !!s.mine || host;
  const wait = live.players.filter((x) => x.status === 'waitlist');
  const bye = () => ask('Leave this session?', left ? 'You can join again while there are spots.' : 'Your spot goes to the first player on the waitlist.', 'Leave', () => leave.run(s.id));

  const foot = tab === 'Chat' ? (inside ? <Composer id={s.id} /> : undefined) : s.mine === 'going' && soon ? <Btn title="I’m here" kind="live" big busy={checkIn.busy} onPress={() => checkIn.run(s.id)} />
    : s.mine === 'here' ? <Btn title="Open the live queue" onPress={() => router.navigate('/queue')} />
    : s.mine === 'going' ? <Btn title="Leave session" kind="secondary" busy={leave.busy} onPress={bye} />
    : s.mine === 'waitlist' ? <Btn title="Leave the waitlist" kind="secondary" busy={leave.busy} onPress={() => leave.run(s.id)} />
    : <Btn title={left ? 'Join session' : 'Join the waitlist'} busy={join.busy} onPress={() => join.run(s.id)} />;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen back title={s.name} subtitle={s.club.name} tabs={<TabBar items={tabs} value={tab} onChange={setTab} />} foot={foot} scroll={tab !== 'Chat'}>
        {tab === 'Details' && (
          <>
            {host && <Btn title="Host controls" kind="secondary" onPress={() => router.push({ pathname: '/host/[id]', params: { id: s.id } })} />}
            <Card style={{ paddingVertical: 8 }}>
              <Fact icon="calendar" text={`${longDay(s.starts_at)}, ${time(s.starts_at)} to ${time(s.ends_at)}`} />
              <Fact icon="pin" text={`${s.venue.name}, ${s.venue.area}`} />
              <Fact icon="court" text={`${plural(s.courts, 'court')}, ${s.minutes_per_game} min games, ${peso(s.fee)}`} />
              <Fact icon="queue" text={formats.find((f) => f.id === s.format)!.title} />
              <Fact icon="players" text={host ? 'You’re hosting' : `Hosted by ${live.names[s.host_id] ?? 'the club'}`} />
            </Card>
            <Card style={{ padding: 16, gap: 8 }}>
              <Row between><Txt k="m">Players joined</Txt>{left ? <Txt k="small" color="inkSoft">{plural(left, 'spot')} left</Txt> : <Tag kind="Full" />}</Row>
              <Txt k="score">{s.going}/{s.player_limit}</Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }} accessible={false}>
                {Array.from({ length: s.player_limit }, (_, i) => <View key={i} style={{ flexGrow: 1, flexBasis: '6.5%', height: 16, borderRadius: 4, backgroundColor: i < s.going ? c.teal : c.card, borderWidth: i < s.going ? 0 : 1.5, borderColor: c.inkSoft }} />)}
              </View>
              {s.waitlist ? <Txt k="small">{plural(s.waitlist, 'player')} on the waitlist</Txt> : null}
            </Card>
            {(s.mine === 'going' && soon) || (!left && !s.mine) || s.mine === 'waitlist' ? (
              <Row gap={12}>
                <View style={{ flex: 1, padding: 16, backgroundColor: c.card, borderWidth: 2, borderColor: c.ink, borderRadius: 16, borderBottomRightRadius: 4 }}><Txt k="name">{s.mine === 'waitlist' ? 'I’ll tell you when a spot opens.' : s.mine ? 'At the court? Tap to join the line.' : 'We’re full! Join the waitlist and I’ll tell you when a spot opens.'}</Txt></View>
                <Panda pose={s.mine ? 'wave' : 'shrug'} width={110} />
              </Row>
            ) : null}
          </>
        )}
        {tab === 'Players' && (inside ? (
          <>
            <View style={{ gap: 8 }}><Head title="Going" note={`${s.going}/${s.player_limit}`} />
              <Card>{live.players.filter((x) => x.status === 'going' || x.status === 'here').map((x) => <PersonRow key={x.profile_id} id={x.profile_id} me={x.profile_id === me} name={live.names[x.profile_id] ?? 'Player'} note={x.status === 'here' ? (x.paused ? 'On a break' : 'At the court') : 'Not here yet'} end={x.status === 'here' ? 'Here' : 'Going'} />)}</Card></View>
            {wait.length > 0 && <View style={{ gap: 8 }}><Head title="Waitlist" note={plural(wait.length, 'player')} /><Card>{wait.map((x, i) => <PersonRow key={x.profile_id} id={x.profile_id} me={x.profile_id === me} name={live.names[x.profile_id] ?? 'Player'} note="Waiting for a spot" end={`${i + 1}${place(i + 1)}`} />)}</Card></View>}
          </>
        ) : <Private text="Join to see who’s playing." />)}
        {tab === 'Matches' && (inside ? <Matches live={live} /> : <Private text="Join to follow the games." />)}
        {tab === 'Chat' && (inside ? <Chat live={live} me={me} /> : <View style={{ padding: 16 }}><Private text="Join to chat with the players." /></View>)}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const Private = ({ text }: { text: string }) => <Card style={{ padding: 16 }}><Row gap={16}><Icon name="lock" /><Txt style={{ flex: 1 }}>{text}</Txt></Row></Card>;

function Matches({ live }: { live: Live }) {
  const n = (id: string) => first(live.names[id]);
  const done = live.matches.filter((m) => m.status === 'done').reverse();
  return (
    <>
      <Courts live={live} />
      <Head title="Finished" note={plural(done.length, 'game')} />
      {done.length ? <View style={{ gap: 8 }}>{done.map((m) => (
        <Card key={m.id} style={{ padding: 16 }}><Row gap={12}>
          <View style={{ flex: 1 }}><Txt k={m.score_a! > m.score_b! ? 'name' : 'body'}>{n(m.a1)} and {n(m.a2)}</Txt><Txt k={m.score_b! > m.score_a! ? 'name' : 'body'}>{n(m.b1)} and {n(m.b2)}</Txt><Txt k="small" color="inkSoft">Court {m.court}, {ago(m.ended_at!)}</Txt></View>
          <Txt k="l">{m.score_a}–{m.score_b}</Txt></Row></Card>
      ))}</View> : <Card style={{ padding: 16 }}><Txt>Scores show up here after the first game.</Txt></Card>}
    </>
  );
}

function Chat({ live, me }: { live: Live; me: string }) {
  const box = useRef<ScrollViewInstance>(null);
  const { data, isLoading } = useQuery({ queryKey: ['messages', live.session.id], queryFn: () => api.messages(live.session.id) });
  if (isLoading) return <Loading />;
  return (
    <ScrollView ref={box} onContentSizeChange={() => box.current?.scrollToEnd({ animated: false })} contentContainerStyle={{ padding: 16, gap: 8 }} keyboardShouldPersistTaps="handled">
      {!data?.length && <Card style={{ padding: 16 }}><Txt>No messages yet. Say hi.</Txt></Card>}
      {data?.map((m) => {
        const mine = m.profile_id === me;
        return (
          <View key={m.id} style={[{ maxWidth: '80%', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12 }, mine ? { alignSelf: 'flex-end', backgroundColor: c.teal, borderBottomRightRadius: 4 } : { alignSelf: 'flex-start', backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderBottomLeftRadius: 4 }]}>
            <Txt k="small" color={mine ? 'card' : 'inkSoft'}>{mine ? 'You' : first(live.names[m.profile_id])}{m.profile_id === live.session.host_id ? ', host' : ''}, {ago(m.created_at)}</Txt>
            <Txt color={mine ? 'card' : 'ink'}>{m.body}</Txt>
          </View>
        );
      })}
    </ScrollView>
  );
}

function Composer({ id }: { id: string }) {
  const [text, set] = useState('');
  const send = useAct(api.sendMessage, () => set(''));
  const ok = text.trim().length > 0 && !send.busy;
  return (
    <Row>
      <TextInput accessibilityLabel="Message" placeholder="Write a message" placeholderTextColor={c.inkSoft} value={text} onChangeText={set} maxLength={500} multiline
        style={[t.body, { flex: 1, color: c.ink, minHeight: 56, maxHeight: 120, borderRadius: 16, borderWidth: 1.5, borderColor: c.inkSoft, backgroundColor: c.bg, paddingHorizontal: 16, paddingVertical: 14 }]} />
      <Pressable accessibilityRole="button" accessibilityLabel="Send" disabled={!ok} onPress={() => send.run(id, text.trim())} style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: c.teal, opacity: ok ? 1 : 0.5, alignItems: 'center', justifyContent: 'center' }}><Icon name="send" color="card" /></Pressable>
    </Row>
  );
}
