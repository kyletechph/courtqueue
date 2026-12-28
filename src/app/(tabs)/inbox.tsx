import { useQueries } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';
import { Panda } from '../../components/Panda';
import { Badge, Btn, Card, Failed, Loading, Row, Screen, Txt } from '../../components/ui';
import { api } from '../../data';
import { useMe, useSessions } from '../../data/hooks';
import { ago } from '../../lib/format';

export default function Inbox() {
  const me = useMe();
  const { data, isLoading, error, refetch } = useSessions();
  const mine = (data ?? []).filter((s) => s.mine || s.host_id === me);
  const chats = useQueries({ queries: mine.map((s) => ({ queryKey: ['messages', s.id], queryFn: () => api.messages(s.id) })) });
  const rows = mine.map((s, i) => ({ s, last: chats[i].data?.at(-1) })).sort((a, b) => (b.last?.created_at ?? '').localeCompare(a.last?.created_at ?? ''));
  return (
    <Screen title="Inbox" subtitle="Chats from your sessions">
      {isLoading ? <Loading /> : error && !data ? <Failed error={error} retry={refetch} /> : rows.length ? (
        <View style={{ gap: 8 }}>
          {rows.map(({ s, last }) => (
            <Card key={s.id} label={`${s.name} chat`} onPress={() => router.push({ pathname: '/session/[id]', params: { id: s.id, tab: 'Chat' } })} style={{ padding: 16 }}>
              <Row gap={12}><Badge name={s.name} dark /><View style={{ flex: 1 }}><Row between><Txt k="name" style={{ flex: 1 }}>{s.name}</Txt>{last ? <Txt k="small" color="inkSoft">{ago(last.created_at)}</Txt> : null}</Row><Txt k="small" color="inkSoft" numberOfLines={2}>{last?.body ?? 'No messages yet. Say hi.'}</Txt></View></Row>
            </Card>
          ))}
        </View>
      ) : <Card style={{ padding: 16, gap: 12, alignItems: 'center' }}><Panda pose="look" width={110} /><Txt>Join a session to chat with its players.</Txt><Btn title="Find a game" style={{ alignSelf: 'stretch' }} onPress={() => router.push('/find')} /></Card>}
    </Screen>
  );
}
