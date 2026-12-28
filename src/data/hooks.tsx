import { onlineManager, QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { Alert as Popup, Platform } from 'react-native';
import { api } from './index';
import type { Live, SessionSummary } from './types';

export const queryClient = new QueryClient({
  defaultOptions: {
    // Keep the last known data for a day, so the queue still shows with no signal.
    queries: { staleTime: 10_000, gcTime: 24 * 3600_000, retry: 1, networkMode: 'offlineFirst' },
    // A tap must never be sent later by surprise. No signal means it fails and says so.
    mutations: { networkMode: 'always', retry: false },
  },
});

const Auth = createContext<{ me: string | null; ready: boolean }>({ me: null, ready: false });
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, set] = useState<{ me: string | null; ready: boolean }>({ me: null, ready: false });
  useEffect(() => api.onAuth((me) => { if (!me) queryClient.clear(); set({ me, ready: true }); }), []);
  return <Auth.Provider value={state}>{children}</Auth.Provider>;
}
export const useAuth = () => useContext(Auth);
/** The signed-in player's id. Only for screens behind sign in. */
export const useMe = () => useAuth().me ?? '';

export function useOnline() {
  const [on, set] = useState(onlineManager.isOnline());
  useEffect(() => onlineManager.subscribe(set), []);
  return on;
}

export const useSessions = () => useQuery({ queryKey: ['sessions'], queryFn: api.sessions, refetchInterval: 60_000 });

export function useLive(id: string | undefined) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['live', id], queryFn: () => api.live(id!), enabled: !!id, refetchInterval: 30_000 });
  useEffect(() => {
    if (!id) return;
    return api.watchSession(id, () => {
      qc.invalidateQueries({ queryKey: ['live', id] });
      qc.invalidateQueries({ queryKey: ['messages', id] });
    });
  }, [id, qc]);
  return q;
}

/** The session that matters right now: checked in first, then one I joined that is on. */
export function useCurrentSession(): { current: SessionSummary | undefined; isLoading: boolean } {
  const { data, isLoading } = useSessions();
  const now = Date.now();
  const mine = (data ?? []).filter((s) => s.mine === 'here' || (s.mine === 'going' && Date.parse(s.starts_at) - now < 2 * 3600_000 && Date.parse(s.ends_at) > now));
  return { current: mine.find((s) => s.mine === 'here') ?? mine[0], isLoading };
}

export function say(title: string, text?: string) {
  if (Platform.OS === 'web') window.alert(text ? `${title}\n${text}` : title);
  else Popup.alert(title, text);
}
export function ask(title: string, text: string, yes: string, then: () => void) {
  if (Platform.OS === 'web') { if (window.confirm(`${title}\n${text}`)) then(); return; }
  Popup.alert(title, text, [{ text: 'Cancel', style: 'cancel' }, { text: yes, style: 'destructive', onPress: then }]);
}

/** Runs one action, refreshes the screens, and shows a plain message if it fails. */
export function useAct<A extends unknown[], R>(fn: (...a: A) => Promise<R>, after?: (r: R) => void) {
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: (a: A) => fn(...a),
    onSuccess: (r) => { qc.invalidateQueries(); after?.(r); },
    onError: (e) => say('That didn’t work', e.message),
  });
  return { run: (...a: A) => m.mutate(a), busy: m.isPending };
}

// Reading a session ----------------------------------------------------------
export const myEntry = (l: Live, me: string) => l.entries.find((e) => e.player1 === me || e.player2 === me);
export const players4 = (m: { a1: string; a2: string; b1: string; b2: string }) => [m.a1, m.a2, m.b1, m.b2];
export const myMatch = (l: Live, me: string) => l.matches.find((m) => m.status !== 'done' && players4(m).includes(me));
export const first = (name?: string) => (name ?? 'Player').split(' ')[0];
export const short = (name?: string) => { const [a, ...b] = (name ?? 'Player').split(' '); return b.length ? `${a} ${b[b.length - 1][0]}.` : a; };
export function teams(m: { a1: string; a2: string; b1: string; b2: string }, me: string) {
  const a = m.a1 === me || m.a2 === me;
  return { mineIsA: a, us: a ? [m.a1, m.a2] : [m.b1, m.b2], them: a ? [m.b1, m.b2] : [m.a1, m.a2], partner: (a ? [m.a1, m.a2] : [m.b1, m.b2]).find((p) => p !== me)! };
}
