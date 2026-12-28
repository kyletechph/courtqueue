import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Panda } from '../components/Panda';
import { Btn, Card, Chip, Field, Loading, Row, Screen, Stepper, Txt } from '../components/ui';
import { api } from '../data';
import { useAct } from '../data/hooks';
import type { Format } from '../data/types';
import { day, dayNumber, formats, peso, time } from '../lib/format';
import { waitWhenFull } from '../queue/estimate';
import { c } from '../theme';

export default function Create() {
  const p = useLocalSearchParams<{ club?: string }>();
  const { data: clubs } = useQuery({ queryKey: ['clubs'], queryFn: api.clubs });
  const hosted = (clubs ?? []).filter((x) => x.mine === 'host');
  const [club, setClub] = useState(p.club);
  const [name, setName] = useState('');
  const [d, setD] = useState(0);
  const [half, setHalf] = useState(36); // half hours after midnight: 6:00 PM
  const [hours, setHours] = useState(3);
  const [courts, setCourts] = useState(2);
  const [limit, setLimit] = useState(24);
  const [minutes, setMinutes] = useState(15);
  const [fee, setFee] = useState(150);
  const [format, setFormat] = useState<Format>('winners_losers');
  const [error, setError] = useState('');
  const save = useAct(api.createSession, (id) => router.replace({ pathname: '/session/[id]', params: { id } }));
  const startOf = (offset: number) => { const x = new Date(); x.setDate(x.getDate() + offset); x.setHours(0, half * 30, 0, 0); return x; };
  const start = startOf(d);
  const end = new Date(start.getTime() + hours * 3600_000);
  const wait = waitWhenFull(limit, courts, minutes);
  const clubId = club ?? hosted[0]?.id;
  if (!clubs) return <Screen title="New session" back><Loading /></Screen>;
  if (!clubId) return <Screen title="New session" back foot={<Btn title="Start a club" onPress={() => router.replace('/new-club')} />}><Txt>You need a club before you can host a session.</Txt></Screen>;
  const go = () => {
    if (name.trim().length < 2) return setError('Give your session a name.');
    if (end.getTime() < Date.now()) return setError('That time has already passed.');
    setError('');
    save.run({ club_id: clubId, name: name.trim(), starts_at: start.toISOString(), ends_at: end.toISOString(), courts, player_limit: limit, minutes_per_game: minutes, fee, format });
  };
  return (
    <Screen title="New session" subtitle={clubs.find((x) => x.id === clubId)?.name} back foot={<Btn title="Create session" busy={save.busy} onPress={go} />}>
      {hosted.length > 1 && <Row style={{ flexWrap: 'wrap' }}>{hosted.map((x) => <Chip key={x.id} label={x.name} on={x.id === clubId} onPress={() => setClub(x.id)} />)}</Row>}
      <Field label="Session name" placeholder="Sunday Smash" value={name} onChangeText={setName} maxLength={60} error={error} />
      <View style={{ gap: 8 }}><Txt k="tag">Day</Txt><Row style={{ flexWrap: 'wrap' }}>{Array.from({ length: 14 }, (_, i) => startOf(i).toISOString()).map((iso, i) => <Chip key={i} label={i === 0 ? 'Today' : `${day(iso)} ${dayNumber(iso)}`} on={d === i} onPress={() => setD(i)} />)}</Row></View>
      <Card style={{ paddingVertical: 8 }}>
        <Stepper label="Starts" value={half} onChange={setHalf} min={10} max={46} show={time(start.toISOString())} />
        <Stepper label="Hours" value={hours} onChange={setHours} min={1} max={8} />
        <Stepper label="Courts" value={courts} onChange={setCourts} min={1} max={12} />
        <Stepper label="Player limit" value={limit} onChange={setLimit} min={4} max={96} step={2} />
        <Stepper label="Minutes per game" value={minutes} onChange={setMinutes} min={5} max={60} step={5} />
        <Stepper label="Fee per player" value={fee} onChange={setFee} min={0} max={2000} step={10} show={peso(fee)} />
      </Card>
      <View accessible accessibilityLiveRegion="polite" style={{ backgroundColor: c.ink, borderRadius: 16, padding: 16, overflow: 'hidden', minHeight: 150 }}>
        <Txt k="name" color="card">Wait between games when full</Txt>
        <Row style={{ alignItems: 'baseline' }}><Txt k="score" color="card">{wait.minutes}</Txt><Txt k="l" color="card">min</Txt></Row>
        <Txt k="small" color="card">{wait.playing} playing, {wait.waiting} waiting</Txt>
        <Panda pose="look" width={100} style={{ position: 'absolute', right: 12, bottom: -8 }} />
      </View>
      <View style={{ gap: 8 }}><Txt k="tag">Match format</Txt><Row style={{ flexWrap: 'wrap' }}>{formats.map((f) => <Chip key={f.id} label={f.title} on={format === f.id} onPress={() => setFormat(f.id)} />)}</Row><Txt k="small" color="inkSoft">{formats.find((f) => f.id === format)!.about}</Txt></View>
    </Screen>
  );
}
