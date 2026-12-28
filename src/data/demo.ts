/**
 * Demo mode: a whole club night inside the phone. No account or server needed.
 * Other games finish every few seconds so you can see the queue move.
 */
import { QueueEngine } from '../queue/engine';
import type { Backend, Club, ClubMember, ClubSummary, HistoryRow, Match, Message, Profile, Session, SessionSummary, Venue } from './types';

export const ME = 'ren';
const HOUR = 3600_000;
const at = (h: number) => new Date(Date.now() + h * HOUR).toISOString();
const evening = (days: number, hour: number) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(hour, 0, 0, 0); return d; };

const people = ['Ren Salazar', 'Jessa Ramos', 'Paolo Cruz', 'Tin Vergara', 'Marco Dizon', 'Liza Garcia', 'Ramon Sy', 'Angel Perez', 'Nico Bautista', 'Aira Santos',
  'Dennis Lim', 'Grace Uy', 'Jomar Reyes', 'Bea Navarro', 'Migs Torres', 'Kat Flores', 'Ben Aquino', 'Carlo Mendoza', 'Tess Villanueva', 'Joy Villanueva',
  'Kiko Pascual', 'Mika Tolentino', 'Rina Alonzo', 'Leo Castro', 'Bong Dela Cruz', 'Ivy Mercado', 'Paul Ocampo', 'Shai Robles', 'Vic Manalo', 'Ella Soriano'];
const idOf = (name: string) => name.split(' ')[0].toLowerCase();
const profiles: Profile[] = people.map((name, i) => ({ id: idOf(name), name, level: 2 + (i % 3), side: (['either', 'left', 'right'] as const)[i % 3], days: i % 2 ? ['Wed', 'Sun'] : ['Sat', 'Sun'], show_record: true }));
profiles[0].level = 3;
const venues: Venue[] = [
  { id: 'v1', name: 'Kapitolyo Covered Court', area: 'Pasig', lat: 14.5715, lng: 121.0585, courts: 2, sports: ['badminton', 'pickleball'] },
  { id: 'v2', name: 'Barangka Covered Court', area: 'Mandaluyong', lat: 14.5745, lng: 121.036, courts: 3, sports: ['pickleball'] },
  { id: 'v3', name: 'Shaw Badminton Hall', area: 'Mandaluyong', lat: 14.5835, lng: 121.0505, courts: 6, sports: ['badminton'] },
  { id: 'v4', name: 'Concepcion Covered Court', area: 'Marikina', lat: 14.6505, lng: 121.103, courts: 2, sports: ['pickleball'] },
  { id: 'v5', name: 'Maybunga Sports Hall', area: 'Pasig', lat: 14.5765, lng: 121.085, courts: 4, sports: ['badminton', 'pickleball'] },
];
const clubs: Club[] = [
  { id: 'c1', name: 'Kapitolyo Smashers', sport: 'badminton', venue_id: 'v1', created_by: 'tess' },
  { id: 'c2', name: 'Marikina Picklers', sport: 'pickleball', venue_id: 'v4', created_by: ME },
  { id: 'c3', name: 'Mandaluyong Dinkers', sport: 'pickleball', venue_id: 'v2', created_by: 'joy' },
  { id: 'c4', name: 'Shaw Shuttlers', sport: 'badminton', venue_id: 'v3', created_by: 'kiko' },
];
const ids = profiles.map((p) => p.id);
const members: ClubMember[] = [
  ...ids.slice(0, 26).map((p) => ({ club_id: 'c1', profile_id: p, role: p === 'tess' ? 'host' as const : 'member' as const })),
  ...[ME, ...ids.slice(18)].map((p) => ({ club_id: 'c2', profile_id: p, role: p === ME ? 'host' as const : 'member' as const })),
  ...ids.slice(12, 28).map((p) => ({ club_id: 'c3', profile_id: p, role: p === 'joy' ? 'host' as const : 'member' as const })),
  ...ids.slice(5, 24).map((p) => ({ club_id: 'c4', profile_id: p, role: p === 'kiko' ? 'host' as const : 'member' as const })),
];

const name = (id: string) => profiles.find((p) => p.id === id)?.name ?? 'Player';
const engine = new QueueEngine(name);
const messages: Message[] = [];
const add = (id: string, club_id: string, host_id: string, title: string, start: Date | string, hours: number, o: Partial<Session>) => {
  const starts_at = typeof start === 'string' ? start : start.toISOString();
  engine.sessions.push({ id, club_id, host_id, name: title, starts_at, ends_at: new Date(Date.parse(starts_at) + hours * HOUR).toISOString(), courts: 2, player_limit: 24, minutes_per_game: 15, fee: 150, format: 'winners_losers', ...o });
};

function finished(session: string, court: number, four: [string, string, string, string], a: number, b: number, hoursAgo: number) {
  const when = at(-hoursAgo);
  engine.matches.push({ id: engine.id('match'), session_id: session, court, entry_a: '', entry_b: '', a1: four[0], a2: four[1], b1: four[2], b2: four[3], on_my_way: [], status: 'done', score_a: a, score_b: b, called_at: when, started_at: when, ended_at: when });
}

function seed() {
  add('s1', 'c1', 'tess', 'Kapitolyo Smash', at(-1), 4, {});
  add('s2', 'c2', ME, 'Marikina Open Play', at(-0.5), 3, { player_limit: 16, fee: 100 });
  add('s3', 'c1', 'tess', 'Morning Rally', evening(6, 6), 3, { player_limit: 12 });
  add('s4', 'c3', 'joy', 'Barangka Doubles', evening(2, 19), 3, { courts: 3, player_limit: 16, fee: 100 });
  add('s5', 'c4', 'kiko', 'After Office Doubles', evening(1, 18), 3, { courts: 3, fee: 180 });
  add('past', 'c1', 'tess', 'Last week', at(-24 * 7), 4, {});

  // Kapitolyo Smash: two games on, five pairs' worth of people waiting. Carlo needs a partner: you.
  for (const p of ['jessa', 'paolo', 'tin', 'marco', 'liza', 'ramon', 'angel', 'nico', 'aira', 'dennis', 'grace', 'jomar', 'bea', 'migs', 'kat', 'ben', 'carlo']) { engine.join('s1', p); engine.checkIn('s1', p); }
  engine.join('s1', ME);
  // Marikina Open Play: you are the host.
  engine.join('s2', ME);
  for (const p of ['joy', 'kiko', 'mika', 'rina', 'leo', 'bong', 'ivy', 'paul', 'shai', 'vic', 'ella']) { engine.join('s2', p); if (p !== 'ella') engine.checkIn('s2', p); }
  for (const p of ids.slice(4, 16)) engine.join('s3', p);
  for (const p of ids.slice(14, 23)) engine.join('s4', p);
  for (const p of ids.slice(5, 25)) engine.join('s5', p);
  for (const p of engine.players) p.paid = p.session_id === 's1' ? p.profile_id !== 'grace' : ['joy', 'kiko', 'mika', 'rina', 'leo'].includes(p.profile_id);
  const started = [10, 4, 6, 2];
  engine.matches.forEach((m, i) => { m.status = 'playing'; m.started_at = new Date(Date.now() - started[i % 4] * 60000).toISOString(); });
  const line = engine.entries.filter((e) => e.session_id === 's1' && e.state === 'waiting');
  line.forEach((e, i) => { e.side = i < 2 ? 'losers' : i < 4 ? 'winners' : 'new'; });

  const rivals: [string, string][] = [['bea', 'migs'], ['liza', 'nico'], ['tin', 'marco'], ['jessa', 'paolo'], ['aira', 'dennis'], ['grace', 'jomar']];
  const partners = ['carlo', 'carlo', 'kat', 'ben', 'carlo', 'kat', 'carlo', 'ben', 'carlo', 'kat', 'carlo', 'ben'];
  const theirs = [8, 6, 11, 9, 7, 5, 11, 9, 4, 11, 6, 8];
  theirs.forEach((b, i) => finished('past', 1 + (i % 2), [ME, partners[i], ...rivals[i % 6]] as never, b === 11 ? 9 : 11, b, 24 * 7 - i * 0.25));
  for (let i = 0; i < 24; i++) { const [x, y] = [rivals[i % 6], rivals[(i * 5 + 1) % 6]]; if (x !== y) finished('past', 2, [...x, ...y], i % 3 ? 11 : 7, i % 3 ? 6 : 11, 24 * 7 - i * 0.2); }

  const say = (session_id: string, who: string, body: string, minutes: number) => messages.push({ id: engine.id('msg'), session_id, profile_id: who, body, created_at: new Date(Date.now() - minutes * 60000).toISOString() });
  say('s1', 'tess', 'Courts are ready. Games start on time.', 70);
  say('s1', 'migs', 'Bringing extra shuttles, two tubes.', 64);
  say('s1', 'bea', 'Anyone near Shaw? I can pick you up.', 60);
  say('s2', 'joy', 'Water and ice are by the entrance.', 20);
  engine.alerts = [];
  engine.notify(ME, 'new_session', 'New session in your club', 'Morning Rally', 's3');
}

const listeners = new Set<() => void>();
const changed = () => listeners.forEach((f) => f());
let seeded = false;
let timer: ReturnType<typeof setInterval> | undefined;

/** Every few seconds: called games start, and the oldest game you are not in finishes. */
function tick() {
  for (const id of ['s1', 's2']) {
    const open = engine.matches.filter((m) => m.session_id === id && m.status !== 'done');
    for (const m of open) {
      const mine = [m.a1, m.a2, m.b1, m.b2].includes(ME);
      if (mine) { if (m.status === 'called') m.on_my_way = [...new Set([...m.on_my_way, ...[m.a1, m.a2, m.b1, m.b2].filter((p) => p !== ME)])]; continue; }
      // In the session you host, games start when you say so.
      if (id === 's1' && m.status === 'called' && Date.now() - Date.parse(m.called_at) > 4000) engine.start(m.id, m.a1);
    }
    if (id === 's1' && !document_hidden()) {
      const done = open.filter((m) => m.status === 'playing' && ![m.a1, m.a2, m.b1, m.b2].includes(ME)).sort((a, b) => a.called_at.localeCompare(b.called_at))[0];
      if (done && Math.random() < 0.5) { const lose = 4 + Math.floor(Math.random() * 6); const a = Math.random() < 0.5; engine.saveScore(done.id, done.a1, a ? 11 : lose, a ? lose : 11); }
    }
  }
  changed();
}
const document_hidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden';

const summary = (s: Session): SessionSummary => {
  const club = clubs.find((x) => x.id === s.club_id)!;
  const pl = engine.players.filter((p) => p.session_id === s.id);
  return { ...s, club, venue: venues.find((v) => v.id === club.venue_id)!, going: pl.filter((p) => p.status === 'going' || p.status === 'here').length, waitlist: pl.filter((p) => p.status === 'waitlist').length, mine: pl.find((p) => p.profile_id === ME && p.status !== 'left')?.status ?? null };
};
const clubSummary = (x: Club): ClubSummary => ({ ...x, venue: venues.find((v) => v.id === x.venue_id)!, members: members.filter((m) => m.club_id === x.id).length, mine: members.find((m) => m.club_id === x.id && m.profile_id === ME)?.role ?? null });
const upcomingSessions = () => engine.sessions.filter((s) => Date.parse(s.ends_at) > Date.now()).map(summary).sort((a, b) => a.starts_at.localeCompare(b.starts_at));

export function toHistory(m: Match, id: string, nameOf: (id: string) => string, session: string): HistoryRow {
  const a = m.a1 === id || m.a2 === id;
  const [me, them] = a ? [[m.a1, m.a2], [m.b1, m.b2]] : [[m.b1, m.b2], [m.a1, m.a2]];
  const [mine, theirs] = a ? [m.score_a!, m.score_b!] : [m.score_b!, m.score_a!];
  return { match: m, partner: nameOf(me.find((p) => p !== id)!), opponents: [nameOf(them[0]), nameOf(them[1])], won: mine > theirs, mine, theirs, session };
}
const historyOf = (id: string) => engine.matches.filter((m) => m.status === 'done' && [m.a1, m.a2, m.b1, m.b2].includes(id))
  .sort((a, b) => b.ended_at!.localeCompare(a.ended_at!)).map((m) => toHistory(m, id, name, engine.session(m.session_id).name));
const record = (id: string) => { const h = historyOf(id); const wins = h.filter((x) => x.won).length; return { wins, losses: h.length - wins }; };

let signedIn = false;
const authListeners = new Set<(id: string | null) => void>();
const setSigned = (v: boolean) => { signedIn = v; authListeners.forEach((f) => f(v ? ME : null)); };
const act = <T>(f: () => T) => { const r = f(); changed(); return r; };
/** Screens get copies, so nothing outside can change the data by accident. */
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));

export function createDemo(): Backend {
  if (!seeded) { seeded = true; seed(); }
  return {
    demo: true,
    onAuth(cb) { authListeners.add(cb); cb(signedIn ? ME : null); return () => authListeners.delete(cb); },
    async sendCode() {}, async verifyCode() { setSigned(true); }, async signInWithGoogle() { setSigned(true); }, async signOut() { setSigned(false); },
    async profile(id) { const p = profiles.find((x) => x.id === id); if (!p) throw new Error('Player not found'); return copy(p); },
    async saveProfile(p) { act(() => Object.assign(profiles[0], p)); },
    async stats(id) { return id !== ME && !profiles.find((p) => p.id === id)?.show_record ? { wins: 0, losses: 0 } : record(id); },
    async history(id) { return copy(historyOf(id)); },
    async teammates() {
      const m = new Map<string, { games: number; wins: number }>();
      for (const x of engine.matches) {
        if (x.status !== 'done') continue;
        const side = [[x.a1, x.a2], [x.b1, x.b2]].findIndex((t) => t.includes(ME));
        if (side < 0) continue;
        const mate = (side ? [x.b1, x.b2] : [x.a1, x.a2]).find((p) => p !== ME)!;
        const r = m.get(mate) ?? { games: 0, wins: 0 };
        r.games++; if ((x.score_a! > x.score_b!) === (side === 0)) r.wins++;
        m.set(mate, r);
      }
      return [...m].map(([id, r]) => ({ ...profiles.find((p) => p.id === id)!, ...r })).sort((a, b) => b.games - a.games);
    },
    async sessions() { return copy(upcomingSessions()); },
    async live(id) {
      const players = engine.players.filter((p) => p.session_id === id);
      const matches = engine.matches.filter((m) => m.session_id === id);
      const names = Object.fromEntries(profiles.map((p) => [p.id, p.name]));
      return copy({ session: summary(engine.session(id)), players, entries: engine.entries.filter((e) => e.session_id === id && e.state !== 'done'), matches, names, fetchedAt: new Date().toISOString() });
    },
    async venues() { return copy(venues); },
    async clubs() { return copy(clubs.map(clubSummary)); },
    async club(id) {
      const x = clubs.find((k) => k.id === id);
      if (!x) throw new Error('Club not found');
      return copy({ ...clubSummary(x), people: members.filter((m) => m.club_id === id).map((m) => ({ ...profiles.find((p) => p.id === m.profile_id)!, role: m.role })), sessions: upcomingSessions().filter((s) => s.club_id === id) });
    },
    async ranking(club) {
      return members.filter((m) => m.club_id === club).map((m) => {
        const h = engine.matches.filter((x) => x.status === 'done' && engine.session(x.session_id).club_id === club && [x.a1, x.a2, x.b1, x.b2].includes(m.profile_id));
        const wins = h.filter((x) => (x.score_a! > x.score_b!) === (x.a1 === m.profile_id || x.a2 === m.profile_id)).length;
        return { profile_id: m.profile_id, name: name(m.profile_id), wins, losses: h.length - wins };
      }).filter((r) => r.wins + r.losses >= 10).sort((a, b) => b.wins / (b.wins + b.losses) - a.wins / (a.wins + a.losses) || b.wins - a.wins);
    },
    async createClub(n, sport, venue_id) { return act(() => { const id = engine.id('club'); clubs.push({ id, name: n, sport, venue_id, created_by: ME }); members.push({ club_id: id, profile_id: ME, role: 'host' }); return id; }); },
    async joinClub(id) { act(() => { if (!members.some((m) => m.club_id === id && m.profile_id === ME)) members.push({ club_id: id, profile_id: ME, role: 'member' }); }); },
    async createSession(s) { return act(() => { const id = engine.id('session'); engine.sessions.push({ ...s, id, host_id: ME }); return id; }); },
    async joinSession(id) { return act(() => engine.join(id, ME)); },
    async leaveSession(id) { act(() => engine.leave(id, ME)); },
    async checkIn(id) { act(() => engine.checkIn(id, ME)); },
    async setPaused(s, p, v) { act(() => engine.setPaused(s, ME, p, v)); },
    async removePlayer(s, p) { act(() => engine.remove(s, ME, p)); },
    async setPaid(s, p, v) { act(() => engine.setPaid(s, ME, p, v)); },
    async setFormat(s, f) { act(() => engine.setFormat(s, ME, f)); },
    async onMyWay(m) { act(() => engine.onMyWay(m, ME)); },
    async startMatch(m) { act(() => engine.start(m, ME)); },
    async noShow(m, p) { act(() => engine.noShow(m, ME, p)); },
    async saveScore(m, a, b) { act(() => engine.saveScore(m, ME, a, b)); },
    async editScore(m, a, b) { act(() => engine.editScore(m, ME, a, b)); },
    async invite() {},
    async messages(s) { return copy(messages.filter((m) => m.session_id === s)); },
    async sendMessage(session_id, body) { act(() => messages.push({ id: engine.id('msg'), session_id, profile_id: ME, body, created_at: new Date().toISOString() })); },
    async alerts() { return copy(engine.alerts.filter((a) => a.profile_id === ME).reverse()); },
    async markAlertsRead() { act(() => engine.alerts.forEach((a) => { if (a.profile_id === ME) a.read = true; })); },
    async savePushToken() {},
    watchSession(_id, cb) { listeners.add(cb); timer ??= setInterval(tick, 5000); return () => { listeners.delete(cb); if (!listeners.size) { clearInterval(timer); timer = undefined; } }; },
    watchAlerts(cb) {
      let seen = engine.alerts.length;
      const f = () => { for (const a of engine.alerts.slice(seen)) if (a.profile_id === ME) cb(copy(a)); seen = engine.alerts.length; };
      listeners.add(f);
      timer ??= setInterval(tick, 5000);
      return () => { listeners.delete(f); };
    },
  };
}
