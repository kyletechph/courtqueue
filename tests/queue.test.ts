import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Entry, Format, Match, SessionPlayer } from '../src/data/types';
import { QueueEngine } from '../src/queue/engine';

// Players are p1, p2, ... The host is p99.
type Sim = {
  setup(o: { courts: number; limit?: number; format?: Format }): Promise<void>;
  call(fn: string, as: string, ...args: unknown[]): Promise<unknown>;
  matches(): Promise<Match[]>;
  entries(): Promise<Entry[]>;
  players(): Promise<SessionPlayer[]>;
  alerts(who: string): Promise<string[]>;
};

const HOUR = 3600_000;
function engineSim(): Sim {
  let e: QueueEngine;
  return {
    async setup({ courts, limit = 24, format = 'winners_losers' }) {
      e = new QueueEngine();
      e.sessions.push({ id: 's', club_id: 'c', host_id: 'p99', name: 'Sunday Smash', starts_at: new Date(Date.now() - HOUR).toISOString(),
        ends_at: new Date(Date.now() + HOUR).toISOString(), courts, player_limit: limit, minutes_per_game: 15, fee: 150, format });
    },
    async call(fn, as, ...a) {
      const x = a as never[];
      const map: Record<string, () => unknown> = {
        join: () => e.join('s', as), leave: () => e.leave('s', as), here: () => e.checkIn('s', as),
        remove: () => e.remove('s', as, x[0]), pause: () => e.setPaused('s', as, x[0], x[1]),
        start: () => e.start(x[0], as), score: () => e.saveScore(x[0], as, x[1], x[2]), edit: () => e.editScore(x[0], as, x[1], x[2]),
        noShow: () => e.noShow(x[0], as, x[1]), format: () => e.setFormat('s', as, x[0]),
      };
      return map[fn]();
    },
    matches: async () => structuredClone(e.matches), entries: async () => structuredClone(e.entries),
    players: async () => structuredClone(e.players), alerts: async (w) => e.alerts.filter((a) => a.profile_id === w).map((a) => a.kind),
  };
}

const uid = (p: string) => `00000000-0000-0000-0000-${p.slice(1).padStart(12, '0')}`;
const back = (v: unknown) => (typeof v === 'string' && v.startsWith('00000000-0000-0000-0000-') ? `p${Number(v.slice(24))}` : v);
const S = 'aaaaaaaa-0000-0000-0000-000000000001';
let db: PGlite;
const sql = ['0001_schema', '0002_functions', '0003_security'].map((f) => readFileSync(`supabase/migrations/${f}.sql`, 'utf8'));

beforeAll(async () => {
  db = new PGlite();
  // The parts of Supabase the migrations rely on.
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
    grant usage on schema auth to authenticated, anon; grant execute on function auth.uid() to authenticated, anon;`);
  for (const f of sql) await db.exec(f);
  for (let i = 1; i <= 99; i++) await db.query(`insert into auth.users values ($1, $2)`, [uid(`p${i}`), { full_name: `p${i}` }]);
  await db.exec(`insert into venues (id, name, area, lat, lng, courts, sports) values ('${S}', 'Hall', 'Pasig', 14.5, 121, 2, '{badminton}');
    insert into clubs values ('${S}', 'Club', 'badminton', '${S}', '${uid('p99')}');
    insert into club_members values ('${S}', '${uid('p99')}', 'host');`);
});
afterAll(() => db.close());

/** Runs as a signed-in player, with row level security on. */
async function asUser<T>(who: string, q: string, args: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('app.uid', $1, true)`, [who ? uid(who) : '']);
    await tx.exec('set local role authenticated');
    return (await tx.query<T>(q, args)).rows;
  });
}
const clean = <T,>(rows: T[]) => rows.map((r) => Object.fromEntries(Object.entries(r as object).map(([k, v]) => [k, Array.isArray(v) ? v.map(back) : back(v)])) as T);

function sqlSim(): Sim {
  const names: Record<string, [string, string[]]> = {
    join: ['join_session', ['s']], leave: ['leave_session', ['s']], here: ['check_in', ['s']], remove: ['remove_player', ['s', 'p']],
    pause: ['set_paused', ['s', 'p', 'v']], start: ['start_match', ['v']], score: ['save_score', ['v', 'v', 'v']], edit: ['edit_score', ['v', 'v', 'v']],
    noShow: ['no_show', ['v', 'p']], format: ['set_format', ['s', 'v']],
  };
  return {
    async setup({ courts, limit = 24, format = 'winners_losers' }) {
      await db.exec('delete from sessions');
      await db.query(`insert into sessions (id, club_id, host_id, name, starts_at, ends_at, courts, player_limit, minutes_per_game, fee, format)
        values ($1, $1, $2, 'Sunday Smash', now() - interval '1 hour', now() + interval '1 hour', $3, $4, 15, 150, $5)`, [S, uid('p99'), courts, limit, format]);
    },
    async call(fn, as, ...a) {
      const [name, kinds] = names[fn];
      const rest = [...a];
      const args = kinds.map((k) => (k === 's' ? S : k === 'p' ? uid(rest.shift() as string) : rest.shift()));
      const [row] = await asUser<{ r: unknown }>(as, `select ${name}(${args.map((_, i) => `$${i + 1}`).join(',')}) as r`, args);
      return row.r;
    },
    matches: async () => clean((await db.query<Match>(`select * from matches order by called_at`)).rows),
    entries: async () => clean((await db.query<Entry>(`select * from queue_entries order by id`)).rows),
    players: async () => clean((await db.query<SessionPlayer>(`select * from session_players order by joined_at`)).rows),
    alerts: async (w) => (await db.query<{ kind: string }>(`select kind from notifications where profile_id = $1 order by created_at`, [uid(w)])).rows.map((r) => r.kind),
  };
}

for (const [label, make] of [['demo engine', engineSim], ['server SQL', sqlSim]] as const) {
  describe(`queue rules: ${label}`, () => {
    const q = make();
    const arrive = async (from: number, to: number) => { for (let i = from; i <= to; i++) { await q.call('join', `p${i}`); await q.call('here', `p${i}`); } };
    const on = async () => (await q.matches()).filter((m) => m.status !== 'done').sort((a, b) => a.court - b.court);
    const team = (m: Match) => [[m.a1, m.a2].sort().join('+'), [m.b1, m.b2].sort().join('+')].sort().join(' v ');
    const line = async () => (await q.entries()).filter((e) => e.state === 'waiting').sort((a, b) => a.seq - b.seq).map((e) => `${e.player1}+${e.player2 ?? '?'}:${e.side}`);

    it('pairs arrivals in order and calls the first game once four are here', async () => {
      await q.setup({ courts: 2 });
      await arrive(1, 3);
      expect(await on()).toHaveLength(0);
      expect(await line()).toEqual(['p1+p2:new', 'p3+?:new']);
      await arrive(4, 4);
      expect((await on()).map(team)).toEqual(['p1+p2 v p3+p4']);
      expect(await q.alerts('p1')).toContain('your_turn');
      await arrive(5, 8);
      expect((await on()).map((m) => [m.court, team(m)])).toEqual([[1, 'p1+p2 v p3+p4'], [2, 'p5+p6 v p7+p8']]);
    });

    it('sends winners to winners and losers to losers from the other court', async () => {
      await q.setup({ courts: 2 });
      await arrive(1, 8);
      const [c1, c2] = await on();
      await q.call('score', 'p1', c1.id, 11, 5);
      // Both pairs wait: their opponents come from court 2.
      expect((await on()).map((m) => m.court)).toEqual([2]);
      expect(await line()).toEqual(['p1+p2:winners', 'p3+p4:losers']);
      await q.call('score', 'p5', c2.id, 7, 11);
      expect((await on()).map(team).sort()).toEqual(['p1+p2 v p7+p8', 'p3+p4 v p5+p6']);
    });

    it('lets a new pair step in rather than leaving a court empty', async () => {
      await q.setup({ courts: 2 });
      await arrive(1, 10);
      const [c1] = await on();
      await q.call('score', 'p1', c1.id, 11, 5);
      expect((await on()).map(team)).toContain('p1+p2 v p10+p9');
    });

    it('never stalls when one court is all there is', async () => {
      await q.setup({ courts: 1 });
      await arrive(1, 4);
      for (let i = 0; i < 5; i++) {
        const [m] = await on();
        expect(m).toBeTruthy();
        await q.call('score', m.a1, m.id, 11, 9);
      }
      expect(await on()).toHaveLength(1);
    });

    it('refuses a second score, a tie, and a score from someone not in the game', async () => {
      await q.setup({ courts: 1 });
      await arrive(1, 8);
      const [m] = await on();
      await expect(q.call('score', 'p1', m.id, 9, 9)).rejects.toThrow('needs a winner');
      await expect(q.call('score', 'p7', m.id, 11, 9)).rejects.toThrow('not in this game');
      await q.call('score', 'p1', m.id, 11, 9);
      await expect(q.call('score', 'p2', m.id, 11, 9)).rejects.toThrow('already saved');
    });

    it('keeps the partner in place when someone takes a break, and sends the returner to the back', async () => {
      await q.setup({ courts: 1 });
      await arrive(1, 8);
      await q.call('pause', 'p5', 'p5', true);
      expect(await line()).toEqual(['p6+?:new', 'p7+p8:new']);
      await q.call('pause', 'p5', 'p5', false);
      expect(await line()).toEqual(['p6+p5:new', 'p7+p8:new']);
      await expect(q.call('pause', 'p1', 'p1', true)).rejects.toThrow('Finish the game');
      await expect(q.call('pause', 'p7', 'p8', true)).rejects.toThrow('Only the host');
    });

    it('handles a no-show without punishing the other three', async () => {
      await q.setup({ courts: 1 });
      await arrive(1, 7);
      const [m] = await on();
      await expect(q.call('noShow', 'p1', m.id, 'p2')).rejects.toThrow('Only the host');
      await q.call('noShow', 'p99', m.id, 'p2');
      expect((await on()).map(team)).toEqual(['p1+p7 v p3+p4']);
      expect((await q.players()).find((p) => p.profile_id === 'p2')?.paused).toBe(true);
    });

    it('fills the session, keeps a waitlist, and gives a free spot to the first in it', async () => {
      await q.setup({ courts: 1, limit: 4 });
      for (let i = 1; i <= 4; i++) expect(await q.call('join', `p${i}`)).toBe('going');
      expect(await q.call('join', 'p5')).toBe('waitlist');
      expect(await q.call('join', 'p6')).toBe('waitlist');
      await expect(q.call('here', 'p5')).rejects.toThrow('waitlist');
      await q.call('leave', 'p2');
      const st = Object.fromEntries((await q.players()).map((p) => [p.profile_id, p.status]));
      expect(st).toMatchObject({ p2: 'left', p5: 'going', p6: 'waitlist' });
      expect(await q.alerts('p5')).toContain('spot_open');
    });

    it('runs the other formats', async () => {
      await q.setup({ courts: 1, format: 'mix' });
      await arrive(1, 4);
      let [m] = await on();
      await q.call('score', 'p1', m.id, 11, 2);
      expect((await on()).map(team)).toEqual(['p1+p3 v p2+p4']);

      await q.setup({ courts: 1, format: 'stay_on' });
      await arrive(1, 8);
      [m] = await on();
      await q.call('score', 'p1', m.id, 11, 2);
      expect((await on()).map(team)).toEqual(['p1+p2 v p5+p6']);

      await q.setup({ courts: 1, format: 'fixed' });
      await arrive(1, 8);
      [m] = await on();
      await q.call('score', 'p1', m.id, 11, 2);
      expect((await on()).map(team)).toEqual(['p5+p6 v p7+p8']);
    });

    it('swaps sides when the host fixes a score that named the wrong winner', async () => {
      await q.setup({ courts: 2 });
      await arrive(1, 8);
      const [c1] = await on();
      await q.call('score', 'p1', c1.id, 11, 5);
      await expect(q.call('edit', 'p1', c1.id, 5, 11)).rejects.toThrow('Only the host');
      await q.call('edit', 'p99', c1.id, 5, 11);
      expect(await line()).toEqual(['p1+p2:losers', 'p3+p4:winners']);
    });

    it('never puts a player in two places over a long, random night', async () => {
      await q.setup({ courts: 2 });
      await arrive(1, 22);
      let r = 7;
      const rnd = (n: number) => (r = (r * 1103515245 + 12345) % 2147483648) % n;
      for (let i = 0; i < 60; i++) {
        const games = await on();
        expect(games.length, `round ${i}`).toBeGreaterThan(0);
        const g = games[rnd(games.length)];
        await q.call('score', g.a1, g.id, rnd(2) ? 11 : 3, 7);
        const seen = (await q.entries()).filter((e) => e.state !== 'done').flatMap((e) => [e.player1, e.player2]).filter(Boolean);
        expect(new Set(seen).size).toBe(seen.length);
        expect(seen.length).toBe(22);
      }
      const played = new Map<string, number>();
      for (const m of await q.matches()) for (const p of [m.a1, m.a2, m.b1, m.b2]) played.set(p, (played.get(p) ?? 0) + 1);
      expect(played.size).toBe(22);
      console.log(label, 'games per player:', Math.min(...played.values()), 'to', Math.max(...played.values()));
    }, 40_000);
  });
}

describe('security', () => {
  const denied = /permission denied|row-level security/;
  beforeEach(async () => { await sqlSim().setup({ courts: 1 }); });
  it('blocks direct writes and hidden functions', async () => {
    await expect(asUser('p1', `insert into session_players (session_id, profile_id, status) values ('${S}', '${uid('p1')}', 'here')`)).rejects.toThrow(denied);
    await expect(asUser('p1', `update matches set score_a = 1`)).rejects.toThrow(denied);
    await expect(asUser('p1', `select fill_courts('${S}')`)).rejects.toThrow(denied);
    await expect(asUser('p1', `select notify_player('${uid('p2')}', 'x', 'spam', 'spam', null)`)).rejects.toThrow(denied);
    await expect(asUser('p1', `select * from push_tokens`)).rejects.toThrow(denied);
  });
  it('requires sign in', async () => {
    await expect(asUser('', `select join_session('${S}')`)).rejects.toThrow('sign in');
  });
  it('keeps chat, alerts and the player list private', async () => {
    const q = sqlSim();
    await q.call('join', 'p1');
    await asUser('p1', `select send_message('${S}', 'hello')`);
    expect(await asUser('p1', 'select * from messages')).toHaveLength(1);
    expect(await asUser('p2', 'select * from messages')).toHaveLength(0);
    expect(await asUser('p2', 'select * from session_players')).toHaveLength(0);
    expect(await asUser('p2', `select * from session_counts(array['${S}']::uuid[])`)).toMatchObject([{ going: 1 }]);
    await expect(asUser('p2', `select send_message('${S}', 'hi')`)).rejects.toThrow('Join the session');
    await asUser('p1', `select invite_player('${S}', '${uid('p2')}')`);
    await asUser('p1', `select invite_player('${S}', '${uid('p2')}')`);
    expect(await asUser('p2', `select * from notifications where kind = 'invite'`)).toHaveLength(1);
    expect(await asUser('p3', `select * from notifications where kind = 'invite'`)).toHaveLength(0);
  });
  it('lets people edit only their own profile, and hides a private record', async () => {
    await asUser('p1', `update profiles set name = 'Ren' where id = '${uid('p1')}'`);
    await asUser('p1', `update profiles set name = 'Hacked' where id = '${uid('p2')}'`);
    const rows = (await db.query<{ name: string }>(`select name from profiles where id in ('${uid('p1')}','${uid('p2')}') order by id`)).rows;
    expect(rows.map((r) => r.name)).toEqual(['Ren', 'p2']);
    const q = sqlSim();
    for (let i = 1; i <= 4; i++) { await q.call('join', `p${i}`); await q.call('here', `p${i}`); }
    const [m] = await q.matches();
    await q.call('score', 'p1', m.id, 11, 4);
    const st = `select * from player_stats('${uid('p1')}')`;
    expect(await asUser('p9', st)).toEqual([{ wins: 1, losses: 0 }]);
    await asUser('p1', `update profiles set show_record = false where id = '${uid('p1')}'`);
    expect(await asUser('p9', st)).toEqual([{ wins: 0, losses: 0 }]);
    expect(await asUser('p1', st)).toEqual([{ wins: 1, losses: 0 }]);
  });
  it('removes a phone only for its owner', async () => {
    await asUser('p1', `select save_push_token('tok')`);
    await asUser('p2', `select remove_push_token('tok')`);
    expect((await db.query('select * from push_tokens')).rows).toHaveLength(1);
    await asUser('p1', `select remove_push_token('tok')`);
    expect((await db.query('select * from push_tokens')).rows).toHaveLength(0);
  });
  it('only lets a club host create sessions', async () => {
    const make = `select create_session('${S}', 'Night', now(), now() + interval '2 hours', 2, 24, 15, 150, 'mix')`;
    await expect(asUser('p1', make)).rejects.toThrow('Only a club host');
    expect(await asUser('p99', make)).toHaveLength(1);
  });
});
