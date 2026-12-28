/**
 * The queue rules, in memory. Demo mode runs on this.
 * The live app uses the same rules in supabase/migrations/0002_functions.sql.
 * tests/queue.test.ts runs the same scenarios against both, so they cannot drift apart unnoticed.
 */
import type { Alert, Entry, Match, PlayerStatus, Session, SessionPlayer, Side } from '../data/types';

export class QueueEngine {
  sessions: Session[] = [];
  players: SessionPlayer[] = [];
  entries: Entry[] = [];
  matches: Match[] = [];
  alerts: Alert[] = [];
  private seq = 0;
  private ids = 0;
  constructor(private nameOf: (id: string) => string = (id) => id) {}

  id(prefix: string) { return `${prefix}-${++this.ids}`; }
  private now() { return new Date().toISOString(); }
  session(id: string) {
    const s = this.sessions.find((x) => x.id === id);
    if (!s) throw new Error('Session not found');
    return s;
  }
  private player(s: string, u: string) { return this.players.find((p) => p.session_id === s && p.profile_id === u); }
  private waiting(s: string) { return this.entries.filter((e) => e.session_id === s && e.state === 'waiting').sort((a, b) => a.seq - b.seq); }
  private match(id: string) {
    const m = this.matches.find((x) => x.id === id);
    if (!m) throw new Error('Game not found');
    return m;
  }
  private inMatch(m: Match, u: string) { return [m.a1, m.a2, m.b1, m.b2].includes(u); }
  private onlyHost(s: string, u: string) { if (this.session(s).host_id !== u) throw new Error('Only the host can do that'); }

  notify(profile_id: string, kind: string, title: string, body: string, session_id: string | null, match_id: string | null = null) {
    this.alerts.push({ id: this.id('alert'), profile_id, kind, title, body, session_id, match_id, read: false, created_at: this.now() });
  }
  addEntry(session_id: string, player1: string, player2: string | null = null, side: Side = 'new') {
    const e: Entry = { id: this.id('entry'), session_id, player1, player2, side, state: 'waiting', seq: ++this.seq };
    this.entries.push(e);
    return e;
  }

  private pairSolos(s: string) {
    for (;;) {
      const [a, b] = this.waiting(s).filter((e) => !e.player2);
      if (!a || !b) return;
      a.player2 = b.player1;
      b.state = 'done';
      this.notify(a.player1, 'partner', 'You have a partner', `${this.nameOf(b.player1)} is playing with you.`, s);
      this.notify(b.player1, 'partner', 'You have a partner', `${this.nameOf(a.player1)} is playing with you.`, s);
    }
  }

  pickNext(s: string): [Entry, Entry] | null {
    const w = this.waiting(s).filter((e) => e.player2);
    for (const p of w) {
      const later = w.filter((x) => x.seq > p.seq);
      const q = later.find((x) => x.side === p.side) ?? (p.side === 'new' ? later[0] : undefined);
      if (q) return [p, q];
    }
    const idle = !this.matches.some((m) => m.session_id === s && m.status !== 'done');
    for (const p of w) {
      const q = w.find((x) => x.seq > p.seq && (idle || p.side === 'new' || x.side === 'new'));
      if (q) return [p, q];
    }
    return null;
  }

  fillCourts(s: string) {
    const ses = this.session(s);
    this.pairSolos(s);
    if (Date.now() > Date.parse(ses.ends_at)) return;
    for (let court = 1; court <= ses.courts; court++) {
      if (this.matches.some((m) => m.session_id === s && m.court === court && m.status !== 'done')) continue;
      const next = this.pickNext(s);
      if (!next) return;
      const [a, b] = next;
      a.state = b.state = 'playing';
      const m: Match = {
        id: this.id('match'), session_id: s, court, entry_a: a.id, entry_b: b.id,
        a1: a.player1, a2: a.player2!, b1: b.player1, b2: b.player2!, on_my_way: [], status: 'called',
        score_a: null, score_b: null, called_at: this.now(), started_at: null, ended_at: null,
      };
      this.matches.push(m);
      for (const p of [m.a1, m.a2, m.b1, m.b2])
        this.notify(p, 'your_turn', `Your turn: Court ${court}`, "Head over now. Tap to see who you're playing.", s, m.id);
    }
  }

  join(s: string, u: string): PlayerStatus {
    const ses = this.session(s);
    const cur = this.player(s, u);
    if (cur && cur.status !== 'left') return cur.status;
    const taken = this.players.filter((p) => p.session_id === s && (p.status === 'going' || p.status === 'here')).length;
    const status: PlayerStatus = taken < ses.player_limit ? 'going' : 'waitlist';
    this.players = this.players.filter((p) => p !== cur);
    this.players.push({ session_id: s, profile_id: u, status, paused: false, paid: cur?.paid ?? false, joined_at: this.now() });
    return status;
  }

  private leaveLine(s: string, u: string) {
    const e = this.entries.find((x) => x.session_id === s && x.state !== 'done' && (x.player1 === u || x.player2 === u));
    if (!e) return;
    if (e.state === 'playing') throw new Error('Finish the game on court first');
    if (!e.player2) e.state = 'done';
    else { if (e.player1 === u) e.player1 = e.player2; e.player2 = null; }
  }

  private drop(s: string, u: string) {
    const p = this.player(s, u);
    if (!p || p.status === 'left') return;
    this.leaveLine(s, u);
    const was = p.status;
    p.status = 'left';
    p.paused = false;
    if (was !== 'waitlist') {
      const next = this.players.find((x) => x.session_id === s && x.status === 'waitlist');
      if (next) {
        next.status = 'going';
        this.notify(next.profile_id, 'spot_open', 'A spot opened up', `You're in for ${this.session(s).name}.`, s);
      }
    }
    this.fillCourts(s);
  }
  leave(s: string, u: string) { this.drop(s, u); }
  remove(s: string, u: string, target: string) { this.onlyHost(s, u); this.drop(s, target); }

  checkIn(s: string, u: string) {
    const ses = this.session(s);
    const p = this.player(s, u);
    if (!p || p.status === 'left') throw new Error('Join the session first');
    if (p.status === 'waitlist') throw new Error('You are still on the waitlist');
    if (p.status === 'here') return;
    if (Date.now() > Date.parse(ses.ends_at)) throw new Error('This session has ended');
    p.status = 'here';
    p.paused = false;
    this.addEntry(s, u);
    this.fillCourts(s);
  }

  setPaused(s: string, u: string, target: string, paused: boolean) {
    if (u !== target) this.onlyHost(s, u);
    const p = this.player(s, target);
    if (p?.status !== 'here') throw new Error('That player is not checked in');
    if (p.paused === paused) return;
    if (paused) this.leaveLine(s, target);
    else this.addEntry(s, target);
    p.paused = paused;
    this.fillCourts(s);
  }
  setPaid(s: string, u: string, target: string, paid: boolean) {
    this.onlyHost(s, u);
    const p = this.player(s, target);
    if (p) p.paid = paid;
  }
  setFormat(s: string, u: string, f: Session['format']) { this.onlyHost(s, u); this.session(s).format = f; }

  onMyWay(id: string, u: string) {
    const m = this.match(id);
    if (m.status === 'called' && this.inMatch(m, u) && !m.on_my_way.includes(u)) m.on_my_way = [...m.on_my_way, u];
  }
  start(id: string, u: string) {
    const m = this.match(id);
    if (!this.inMatch(m, u) && this.session(m.session_id).host_id !== u) throw new Error('You are not in this game');
    if (m.status === 'called') { m.status = 'playing'; m.started_at = this.now(); }
  }
  noShow(id: string, u: string, target: string) {
    const m = this.match(id);
    this.onlyHost(m.session_id, u);
    if (m.status !== 'called') throw new Error('That game has already started');
    if (!this.inMatch(m, target)) throw new Error('That player is not in this game');
    this.matches = this.matches.filter((x) => x !== m);
    for (const e of this.entries) if (e.id === m.entry_a || e.id === m.entry_b) e.state = 'waiting';
    this.leaveLine(m.session_id, target);
    this.player(m.session_id, target)!.paused = true;
    this.fillCourts(m.session_id);
  }

  private requeue(id: string, side: Side, front = false) {
    const e = this.entries.find((x) => x.id === id)!;
    e.seq = front ? Math.min(1, ...this.waiting(e.session_id).map((x) => x.seq)) - 1 : ++this.seq;
    e.side = side;
    e.state = 'waiting';
  }

  saveScore(id: string, u: string, a: number, b: number) {
    const m = this.match(id);
    const ses = this.session(m.session_id);
    if (!this.inMatch(m, u) && ses.host_id !== u) throw new Error('You are not in this game');
    if (m.status === 'done') throw new Error('This score was already saved');
    if (a === b) throw new Error('A game needs a winner');
    const now = this.now();
    Object.assign(m, { status: 'done', score_a: a, score_b: b, started_at: m.started_at ?? m.called_at, ended_at: now });
    const [win, lose] = a > b ? [m.entry_a, m.entry_b] : [m.entry_b, m.entry_a];
    if (ses.format === 'winners_losers') { this.requeue(win, 'winners'); this.requeue(lose, 'losers'); }
    else if (ses.format === 'fixed') { this.requeue(win, 'new'); this.requeue(lose, 'new'); }
    else if (ses.format === 'stay_on') { this.requeue(win, 'new', true); this.requeue(lose, 'new'); }
    else {
      for (const e of this.entries) if (e.id === win || e.id === lose) e.state = 'done';
      this.addEntry(ses.id, m.a1, m.b1);
      this.addEntry(ses.id, m.a2, m.b2);
    }
    this.fillCourts(ses.id);
  }

  editScore(id: string, u: string, a: number, b: number) {
    const m = this.match(id);
    this.onlyHost(m.session_id, u);
    if (m.status !== 'done') throw new Error('Save the score first');
    if (a === b) throw new Error('A game needs a winner');
    const flipped = a > b !== m.score_a! > m.score_b!;
    m.score_a = a;
    m.score_b = b;
    const pair = this.entries.filter((e) => e.id === m.entry_a || e.id === m.entry_b);
    const later = this.matches.slice(this.matches.indexOf(m) + 1).some((x) => pair.some((e) => e.id === x.entry_a || e.id === x.entry_b));
    if (flipped && !later && pair.length === 2 && pair.every((e) => e.state === 'waiting' && e.side !== 'new')) {
      for (const e of pair) e.side = e.side === 'winners' ? 'losers' : 'winners';
      this.fillCourts(m.session_id);
    }
  }
}
