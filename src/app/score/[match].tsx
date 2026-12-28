import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '../../components/Icon';
import { Panda } from '../../components/Panda';
import { Btn, Card, Failed, Loading, Row, Screen, Txt } from '../../components/ui';
import { api } from '../../data';
import { first, teams, useAct, useLive, useMe } from '../../data/hooks';
import { c } from '../../theme';

export default function Score() {
  const { match, session } = useLocalSearchParams<{ match: string; session: string }>();
  const me = useMe();
  const { data: live, error, refetch } = useLive(session);
  const m = live?.matches.find((x) => x.id === match);
  const editing = m?.status === 'done';
  const [us, setUs] = useState(0);
  const [them, setThem] = useState(0);
  const t = m && teams(m, me);
  const playing = !!m && [m.a1, m.a2, m.b1, m.b2].includes(me);
  useEffect(() => { if (m && editing && t) { setUs((t.mineIsA ? m.score_a : m.score_b) ?? 0); setThem((t.mineIsA ? m.score_b : m.score_a) ?? 0); } }, [m?.id, editing]);
  const save = useAct((a: number, b: number) => (editing ? api.editScore(match, a, b) : api.saveScore(match, a, b)), () => {
    if (editing || !playing) router.back();
    else router.replace({ pathname: '/after/[match]', params: { match, session } });
  });
  if (!live) return <Screen title="Score" back>{error ? <Failed error={error} retry={refetch} /> : <Loading />}</Screen>;
  if (!m || !t) return <Screen title="Score" back><Card style={{ padding: 16 }}><Txt>This game was cancelled. You’re back in line.</Txt></Card></Screen>;
  if (editing && live.session.host_id !== me) return <Screen title="Score" back><Card style={{ padding: 16 }}><Txt>This score is saved. Ask the host if it needs fixing.</Txt></Card></Screen>;

  const n = (id: string) => (id === me ? 'You' : first(live.names[id]));
  const pair = (ids: string[]) => { const s = [...ids].sort((a) => (a === me ? -1 : 0)); return `${n(s[0])} and ${n(s[1])}`; };
  const step = (label: string, value: number, set: (n: number) => void) => {
    const Sq = ({ icon, to }: { icon: 'plus' | 'minus'; to: number }) => (
      <Pressable accessibilityRole="button" accessibilityLabel={`${icon === 'plus' ? 'Add' : 'Take away'} a point: ${label}`} disabled={to < 0 || to > 99} onPress={() => set(to)}
        style={({ pressed }) => ({ width: 104, height: 104, borderRadius: 16, borderWidth: 2, borderColor: c.ink, borderBottomWidth: pressed ? 2 : 6, opacity: to < 0 ? 0.4 : 1, alignItems: 'center', justifyContent: 'center', backgroundColor: icon === 'plus' ? c.teal : c.card })}><Icon name={icon} size={36} color={icon === 'plus' ? 'card' : 'ink'} /></Pressable>
    );
    return <Card style={{ padding: 16, gap: 8 }}><Txt k="m">{label}</Txt><Row between><Sq icon="minus" to={value - 1} /><Txt k="giant" style={{ fontSize: 96, lineHeight: 104 }} accessibilityLiveRegion="polite" maxFontSizeMultiplier={1}>{value}</Txt><Sq icon="plus" to={value + 1} /></Row></Card>;
  };
  const tie = us === them;
  return (
    <Screen title={editing ? 'Fix the score' : `Court ${m.court} score`} subtitle="Tap + or − to set the final score" back
      foot={<Btn title="Save score" big busy={save.busy} disabled={tie} onPress={() => (t.mineIsA ? save.run(us, them) : save.run(them, us))} />}>
      {step(pair(t.us), us, setUs)}
      {step(pair(t.them), them, setThem)}
      <View style={{ backgroundColor: c.tint, borderRadius: 16, paddingHorizontal: 16 }}><Row gap={16}><Panda pose={tie ? 'look' : 'cheer'} width={92} /><View style={{ flex: 1 }}><Txt k="m">{tie ? 'Who won?' : `${pair(us > them ? t.us : t.them)} win`}</Txt><Txt k="small">{tie ? 'A game needs a winner.' : 'Check the score, then save it.'}</Txt></View></Row></View>
    </Screen>
  );
}
