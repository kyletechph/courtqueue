import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Btn, Chip, Field, Loading, Row, Screen, Txt } from '../components/ui';
import { api } from '../data';
import { useAct } from '../data/hooks';
import type { Sport } from '../data/types';
import { sportName } from '../lib/format';

export default function NewClub() {
  const { data: venues } = useQuery({ queryKey: ['venues'], queryFn: api.venues });
  const [name, setName] = useState('');
  const [sport, setSport] = useState<Sport>('badminton');
  const [venue, setVenue] = useState<string>();
  const save = useAct(api.createClub, (id) => router.replace({ pathname: '/club/[id]', params: { id } }));
  return (
    <Screen title="Start a club" subtitle="You’ll be the host" back foot={<Btn title="Create club" busy={save.busy} disabled={name.trim().length < 2 || !venue} onPress={() => save.run(name.trim(), sport, venue!)} />}>
      <Field label="Club name" placeholder="Kapitolyo Smashers" value={name} onChangeText={setName} maxLength={60} />
      <View style={{ gap: 8 }}><Txt k="tag">Sport</Txt><Row>{(['badminton', 'pickleball'] as const).map((s) => <Chip key={s} label={sportName[s]} on={sport === s} onPress={() => setSport(s)} />)}</Row></View>
      <View style={{ gap: 8 }}><Txt k="tag">Where you play</Txt>{venues ? <Row style={{ flexWrap: 'wrap' }}>{venues.map((v) => <Chip key={v.id} label={v.name} on={venue === v.id} onPress={() => setVenue(v.id)} />)}</Row> : <Loading />}</View>
    </Screen>
  );
}
