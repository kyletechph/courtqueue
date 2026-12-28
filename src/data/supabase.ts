import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { AppState, Platform } from 'react-native';
import { toHistory } from './demo';
import type { Backend, Club, ClubMember, ClubSummary, Match, Profile, Session, SessionPlayer, SessionSummary, Venue } from './types';

type ClubRow = Club & { venue: Venue; club_members: { count: number }[] };
/** Where this phone remembers its push address, so signing out can remove it. */
const TOKEN = 'push-token';
type SessionRow = Session & { club: Club & { venue: Venue } };

export function createLive(url: string, key: string): Backend {
  const db = createClient(url, key, {
    auth: { storage: Platform.OS === 'web' ? undefined : AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: Platform.OS === 'web', flowType: 'pkce' },
  });
  if (Platform.OS !== 'web') AppState.addEventListener('change', (s) => (s === 'active' ? db.auth.startAutoRefresh() : db.auth.stopAutoRefresh()));

  /** Turns a Supabase reply into data or a plain error the screens can show. */
  async function get<T>(q: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T> {
    const { data, error } = await q;
    if (error) throw new Error(/fetch|network/i.test(error.message) ? 'No connection. Try again in a moment.' : error.message);
    return data as T;
  }
  const rpc = <T = void>(fn: string, args: Record<string, unknown> = {}) => get<T>(db.rpc(fn, args));
  const uid = async () => {
    const { data } = await db.auth.getSession();
    if (!data.session) throw new Error('Please sign in first');
    return data.session.user.id;
  };
  const namesOf = async (ids: string[]) => {
    const list = [...new Set(ids)];
    if (!list.length) return {} as Record<string, string>;
    const rows = await get<{ id: string; name: string }[]>(db.from('profiles').select('id, name').in('id', list));
    return Object.fromEntries(rows.map((r) => [r.id, r.name]));
  };
  const four = (m: Match) => [m.a1, m.a2, m.b1, m.b2];

  async function summarize(rows: SessionRow[]): Promise<SessionSummary[]> {
    if (!rows.length) return [];
    const ids = rows.map((r) => r.id);
    const me = await uid();
    const [counts, mine] = await Promise.all([
      rpc<{ session_id: string; going: number; waitlist: number }[]>('session_counts', { p_sessions: ids }),
      get<SessionPlayer[]>(db.from('session_players').select('*').eq('profile_id', me).in('session_id', ids)),
    ]);
    return rows.map(({ club: { venue, ...club }, ...s }) => {
      const n = counts.find((x) => x.session_id === s.id);
      const st = mine.find((x) => x.session_id === s.id)?.status;
      return { ...s, club, venue, going: n?.going ?? 0, waitlist: n?.waitlist ?? 0, mine: !st || st === 'left' ? null : st };
    });
  }
  const sessionRows = () => db.from('sessions').select('*, club:clubs(*, venue:venues(*))');
  const clubRows = () => db.from('clubs').select('*, venue:venues(*), club_members(count)');
  const toClub = ({ club_members, ...x }: ClubRow, mine: ClubMember[]): ClubSummary => ({ ...x, members: club_members[0]?.count ?? 0, mine: mine.find((m) => m.club_id === x.id)?.role ?? null });
  const myClubs = async () => get<ClubMember[]>(db.from('club_members').select('*').eq('profile_id', await uid()));
  const matchesOf = (id: string) => get<(Match & { session: { name: string } })[]>(db.from('matches').select('*, session:sessions(name)').eq('status', 'done')
    .or(`a1.eq.${id},a2.eq.${id},b1.eq.${id},b2.eq.${id}`).order('ended_at', { ascending: false }).limit(200));

  return {
    demo: false,
    onAuth(cb) {
      const { data } = db.auth.onAuthStateChange((_e, s) => cb(s?.user.id ?? null));
      return () => data.subscription.unsubscribe();
    },
    async sendCode(phone) { await get(db.auth.signInWithOtp({ phone })); },
    async verifyCode(phone, token) { await get(db.auth.verifyOtp({ phone, token, type: 'sms' })); },
    async signInWithGoogle() {
      const redirectTo = Linking.createURL('sign-in');
      const data = await get<{ url: string }>(db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: Platform.OS !== 'web' } }));
      if (Platform.OS === 'web') return;
      const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (res.type !== 'success') return; // the player closed the window
      const code = Linking.parse(res.url).queryParams?.code;
      if (typeof code !== 'string') throw new Error('Google sign in did not finish. Try again.');
      await get(db.auth.exchangeCodeForSession(code));
    },
    async signOut() {
      const token = await AsyncStorage.getItem(TOKEN);
      if (token) await rpc('remove_push_token', { p_token: token }).then(() => AsyncStorage.removeItem(TOKEN));
      await get(db.auth.signOut({ scope: 'local' }).then((r) => ({ data: null, ...r })));
    },

    profile: (id) => get<Profile>(db.from('profiles').select('id, name, level, side, days, show_record').eq('id', id).single()),
    async saveProfile(p) { await get(db.from('profiles').update(p).eq('id', await uid())); },
    async stats(id) { const [r] = await rpc<{ wins: number; losses: number }[]>('player_stats', { p_player: id }); return r ?? { wins: 0, losses: 0 }; },
    async history(id) {
      const rows = await matchesOf(id);
      const names = await namesOf(rows.flatMap(four));
      return rows.map((m) => toHistory(m, id, (x) => names[x] ?? 'Player', m.session?.name ?? ''));
    },
    async teammates() {
      const me = await uid();
      const tally = new Map<string, { games: number; wins: number }>();
      for (const m of await matchesOf(me)) {
        const a = m.a1 === me || m.a2 === me;
        const mate = (a ? [m.a1, m.a2] : [m.b1, m.b2]).find((p) => p !== me)!;
        const r = tally.get(mate) ?? { games: 0, wins: 0 };
        r.games++;
        if (m.score_a! > m.score_b! === a) r.wins++;
        tally.set(mate, r);
      }
      if (!tally.size) return [];
      const rows = await get<Profile[]>(db.from('profiles').select('id, name, level, side, days, show_record').in('id', [...tally.keys()]));
      return rows.map((p) => ({ ...p, ...tally.get(p.id)! })).sort((x, y) => y.games - x.games);
    },

    async sessions() { return summarize(await get<SessionRow[]>(sessionRows().gt('ends_at', new Date().toISOString()).order('starts_at').limit(100))); },
    async live(id) {
      const [row, players, entries, matches] = await Promise.all([
        get<SessionRow>(sessionRows().eq('id', id).single()),
        get<SessionPlayer[]>(db.from('session_players').select('*').eq('session_id', id).order('joined_at')),
        get<never[]>(db.from('queue_entries').select('*').eq('session_id', id).neq('state', 'done').order('seq')),
        get<Match[]>(db.from('matches').select('*').eq('session_id', id).order('called_at')),
      ]);
      const [[session], names] = await Promise.all([summarize([row]), namesOf([row.host_id, ...players.map((p) => p.profile_id), ...matches.flatMap(four)])]);
      return { session, players, entries, matches, names, fetchedAt: new Date().toISOString() };
    },
    venues: () => get<Venue[]>(db.from('venues').select('*').order('name')),
    async clubs() { const [rows, mine] = await Promise.all([get<ClubRow[]>(clubRows().order('name')), myClubs()]); return rows.map((r) => toClub(r, mine)); },
    async club(id) {
      const [row, mine, people, sessions] = await Promise.all([
        get<ClubRow>(clubRows().eq('id', id).single()), myClubs(),
        get<{ role: 'host' | 'member'; profile: Profile }[]>(db.from('club_members').select('role, profile:profiles(id, name, level, side, days, show_record)').eq('club_id', id).order('role')),
        get<SessionRow[]>(sessionRows().eq('club_id', id).gt('ends_at', new Date().toISOString()).order('starts_at')),
      ]);
      return { ...toClub(row, mine), people: people.map((p) => ({ ...p.profile, role: p.role })), sessions: await summarize(sessions) };
    },
    ranking: (club) => rpc('club_ranking', { p_club: club }),
    createClub: (n, sport, venue) => rpc('create_club', { p_name: n, p_sport: sport, p_venue: venue }),
    joinClub: (id) => rpc('join_club', { p_club: id }),
    createSession: (s) => rpc('create_session', { p_club: s.club_id, p_name: s.name, p_starts: s.starts_at, p_ends: s.ends_at, p_courts: s.courts, p_limit: s.player_limit, p_minutes: s.minutes_per_game, p_fee: s.fee, p_format: s.format }),

    joinSession: (id) => rpc('join_session', { p_session: id }),
    leaveSession: (id) => rpc('leave_session', { p_session: id }),
    checkIn: (id) => rpc('check_in', { p_session: id }),
    setPaused: (s, p, v) => rpc('set_paused', { p_session: s, p_player: p, p_paused: v }),
    removePlayer: (s, p) => rpc('remove_player', { p_session: s, p_player: p }),
    setPaid: (s, p, v) => rpc('set_paid', { p_session: s, p_player: p, p_paid: v }),
    setFormat: (s, f) => rpc('set_format', { p_session: s, p_format: f }),
    onMyWay: (m) => rpc('on_my_way', { p_match: m }),
    startMatch: (m) => rpc('start_match', { p_match: m }),
    noShow: (m, p) => rpc('no_show', { p_match: m, p_player: p }),
    saveScore: (m, a, b) => rpc('save_score', { p_match: m, p_a: a, p_b: b }),
    editScore: (m, a, b) => rpc('edit_score', { p_match: m, p_a: a, p_b: b }),
    invite: (s, p) => rpc('invite_player', { p_session: s, p_player: p }),

    async messages(s) { return (await get<never[]>(db.from('messages').select('*').eq('session_id', s).order('created_at', { ascending: false }).limit(200))).reverse(); },
    sendMessage: (s, body) => rpc('send_message', { p_session: s, p_body: body }),
    alerts: () => get(db.from('notifications').select('*').order('created_at', { ascending: false }).limit(50)),
    async markAlertsRead() { await get(db.from('notifications').update({ read: true }).eq('profile_id', await uid()).eq('read', false)); },
    async savePushToken(token) { await rpc('save_push_token', { p_token: token }); await AsyncStorage.setItem(TOKEN, token); },

    watchSession(id, cb) {
      // One saved score changes several rows. Wait a moment and refresh once.
      let wait: ReturnType<typeof setTimeout> | undefined;
      const soon = () => { clearTimeout(wait); wait = setTimeout(cb, 150); };
      const ch = db.channel(`session-${id}-${Math.random()}`);
      for (const table of ['session_players', 'queue_entries', 'matches', 'messages']) ch.on('postgres_changes', { event: '*', schema: 'public', table, filter: `session_id=eq.${id}` }, soon);
      // Refresh on every (re)connect too, in case something changed while the phone was offline.
      ch.subscribe((status) => { if (status === 'SUBSCRIBED') cb(); });
      return () => { clearTimeout(wait); db.removeChannel(ch); };
    },
    watchAlerts(cb) {
      let ch: ReturnType<typeof db.channel> | undefined;
      let off = false;
      uid().then((me) => {
        if (off) return;
        ch = db.channel(`alerts-${Math.random()}`).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `profile_id=eq.${me}` }, (p) => cb(p.new as never)).subscribe();
      }).catch(() => {});
      return () => { off = true; if (ch) db.removeChannel(ch); };
    },
  };
}
