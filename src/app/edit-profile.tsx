import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Badge, Btn, Card, Chip, Field, Loading, Row, Screen, Stepper, Toggle, Txt } from '../components/ui';
import { api } from '../data';
import { useAct, useMe } from '../data/hooks';
import type { Profile } from '../data/types';

export default function EditProfile() {
  const me = useMe();
  const { data } = useQuery({ queryKey: ['profile', me], queryFn: () => api.profile(me) });
  const [p, set] = useState<Profile | null>(null);
  useEffect(() => { if (data && !p) set(data); }, [data, p]);
  const save = useAct(api.saveProfile, () => router.back());
  if (!p) return <Screen title="Edit profile" back><Loading /></Screen>;
  const { id: _id, ...rest } = p;
  return (
    <Screen title="Edit profile" subtitle="This is what other players see" back foot={<Btn title="Save profile" busy={save.busy} disabled={!p.name.trim()} onPress={() => save.run({ ...rest, name: p.name.trim() })} />}>
      <Badge name={p.name} size={80} />
      <Field label="Name" value={p.name} onChangeText={(name) => set({ ...p, name })} maxLength={60} autoComplete="name" />
      <Card style={{ paddingVertical: 8 }}><Stepper label="Level" value={p.level} min={1} max={5} onChange={(level) => set({ ...p, level })} /></Card>
      <View style={{ gap: 8 }}><Txt k="tag">Side I play</Txt><Row style={{ flexWrap: 'wrap' }}>{(['left', 'right', 'either'] as const).map((s) => <Chip key={s} label={s[0].toUpperCase() + s.slice(1)} on={p.side === s} onPress={() => set({ ...p, side: s })} />)}</Row></View>
      <View style={{ gap: 8 }}><Txt k="tag">Days I can play</Txt><Row style={{ flexWrap: 'wrap' }}>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <Chip key={d} label={d} on={p.days.includes(d)} onPress={() => set({ ...p, days: p.days.includes(d) ? p.days.filter((x) => x !== d) : [...p.days, d] })} />)}</Row></View>
      <Card style={{ padding: 16 }}><Row gap={16}><View style={{ flex: 1 }}><Txt k="name">Wins and losses</Txt><Txt k="small" color="inkSoft">{p.show_record ? 'Players can see my record.' : 'Only I can see my record.'}</Txt></View><Toggle on={p.show_record} yes="Shown" no="Hidden" label="Show my wins and losses" onPress={() => set({ ...p, show_record: !p.show_record })} /></Row></Card>
    </Screen>
  );
}
