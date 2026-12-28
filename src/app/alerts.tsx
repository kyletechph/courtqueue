import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Icon, IconName } from '../components/Icon';
import { Card, Failed, Loading, Row, Screen, Txt } from '../components/ui';
import { api } from '../data';
import type { Alert } from '../data/types';
import { ago } from '../lib/format';
import { c } from '../theme';

const icons: Record<string, IconName> = { your_turn: 'court', partner: 'players', spot_open: 'check', new_session: 'calendar', invite: 'players' };

export default function Alerts() {
  const qc = useQueryClient();
  const { data, error, refetch } = useQuery({ queryKey: ['alerts'], queryFn: api.alerts });
  const [fresh, setFresh] = useState<string[] | null>(null);
  // Remember what was new when the page opened, then mark it all as read.
  useEffect(() => {
    if (!data || fresh) return;
    const ids = data.filter((a) => !a.read).map((a) => a.id);
    setFresh(ids);
    if (ids.length) api.markAlertsRead().then(() => qc.invalidateQueries({ queryKey: ['alerts'] })).catch(() => {});
  }, [data, fresh, qc]);
  const open = (a: Alert) => { if (a.session_id) router.push({ pathname: '/session/[id]', params: { id: a.session_id } }); };
  return (
    <Screen title="Alerts" subtitle={fresh?.length ? `${fresh.length} new` : undefined} back>
      {!data ? (error ? <Failed error={error} retry={refetch} /> : <Loading />) : data.length === 0 ? <Card style={{ padding: 16 }}><Txt>Nothing yet. We’ll tell you when it’s your turn.</Txt></Card> : (
        <View style={{ gap: 8 }}>{data.map((a) => {
          const isNew = fresh?.includes(a.id);
          return (
            <Card key={a.id} label={a.title} onPress={() => open(a)} style={{ padding: 16, ...(isNew && { backgroundColor: c.tint, borderColor: c.teal, borderWidth: 2 }) }}>
              <Row gap={16} style={{ alignItems: 'flex-start' }}><Icon name={icons[a.kind] ?? 'bell'} color="teal" /><View style={{ flex: 1 }}><Txt k="name">{a.title}</Txt><Txt k="small">{a.body}</Txt><Txt k="small" color="inkSoft">{isNew ? 'New, ' : ''}{ago(a.created_at)}</Txt></View></Row>
            </Card>
          );
        })}</View>
      )}
    </Screen>
  );
}
