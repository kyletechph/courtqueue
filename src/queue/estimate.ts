import type { Entry, Live, Match } from '../data/types';

export type Upcoming = { a: Entry; b: Entry | null; court: number | null; minutes: number | null };

/** Minutes left on a game. A game that runs long shows 1, never 0 or less. */
export function minutesLeft(m: Match, perGame: number, now = Date.now()) {
  const from = m.started_at ? Date.parse(m.started_at) : now;
  return Math.max(1, Math.ceil(perGame - (now - from) / 60000));
}

/**
 * Groups the waiting pairs into the games they will most likely play.
 * Same side first, like the real queue. Winners or losers without an opponent stay
 * on their own: they are waiting for a pair from a game that is still on.
 */
export function upcoming(live: Pick<Live, 'session' | 'entries' | 'matches'>, now = Date.now()): Upcoming[] {
  const per = live.session.minutes_per_game;
  const left = live.entries.filter((e) => e.state === 'waiting' && e.player2).sort((x, y) => x.seq - y.seq);
  const free: { court: number; at: number }[] = [];
  for (let c = 1; c <= live.session.courts; c++) {
    const m = live.matches.find((x) => x.court === c && x.status !== 'done');
    free.push({ court: c, at: m ? minutesLeft(m, per, now) : 0 });
  }
  const busy = live.matches.filter((m) => m.status !== 'done').map((m) => minutesLeft(m, per, now));
  const pairs: [Entry, Entry | null][] = [];
  while (left.length) {
    let i = -1;
    let j = -1;
    // The same order the server uses: see pick_next in 0002_functions.sql.
    for (let n = 0; n < left.length && i < 0; n++) {
      j = left.findIndex((q, k) => k > n && q.side === left[n].side);
      if (j < 0 && left[n].side === 'new' && n + 1 < left.length) j = n + 1;
      if (j >= 0) i = n;
    }
    for (let n = 0; n < left.length && i < 0; n++) {
      j = left.findIndex((q, k) => k > n && q.side === 'new');
      if (j >= 0) i = n;
    }
    if (i < 0) { pairs.push(...left.map((e): [Entry, null] => [e, null])); break; }
    const [b] = left.splice(j, 1);
    const [a] = left.splice(i, 1);
    pairs.push([a, b]);
  }
  return pairs.map(([a, b]) => {
    free.sort((x, y) => x.at - y.at || x.court - y.court);
    const slot = free[0];
    const at = slot.at;
    if (b) { slot.at += per; return { a, b, court: slot.court, minutes: Math.max(1, at) }; }
    // Alone on the winners or losers side: the next opponent comes from a game that is still on.
    return { a, b, court: null, minutes: a.side !== 'new' && busy.length ? Math.max(at, Math.min(...busy)) : Math.max(1, at) };
  });
}

/** What a host sees while setting up: the wait between two games when every spot is taken. */
export function waitWhenFull(players: number, courts: number, perGame: number) {
  const playing = Math.min(courts * 4, Math.floor(players / 4) * 4);
  const waiting = players - playing;
  return { playing, waiting, minutes: Math.ceil(waiting / (courts * 4)) * perGame };
}
