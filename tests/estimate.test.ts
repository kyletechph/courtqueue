import { expect, it } from 'vitest';
import type { Entry, Match, SessionSummary, Side } from '../src/data/types';
import { upcoming, waitWhenFull } from '../src/queue/estimate';

const now = Date.parse('2027-01-03T09:42:00Z');
const session = { courts: 2, minutes_per_game: 15 } as SessionSummary;
const entry = (seq: number, side: Side): Entry => ({ id: `e${seq}`, session_id: 's', player1: 'a', player2: 'b', side, state: 'waiting', seq });
const game = (court: number, minutesAgo: number) => ({ court, status: 'playing', started_at: new Date(now - minutesAgo * 60000).toISOString() }) as Match;

it('groups the line into games with a court and a wait, like the live queue design', () => {
  const entries = [entry(1, 'losers'), entry(2, 'losers'), entry(3, 'winners'), entry(4, 'winners'), entry(5, 'new')];
  const u = upcoming({ session, entries, matches: [game(1, 10), game(2, 4)] }, now);
  expect(u.map((x) => [x.a.seq, x.b?.seq, x.court, x.minutes])).toEqual([[1, 2, 1, 5], [3, 4, 2, 11], [5, undefined, null, 20]]);
});
it('leaves a lone winning pair waiting for a winner', () => {
  const u = upcoming({ session, entries: [entry(1, 'winners'), entry(2, 'losers')], matches: [game(2, 4)] }, now);
  expect(u.map((x) => [x.b, x.minutes])).toEqual([[null, 11], [null, 11]]);
});
it('estimates the wait for a full session', () => {
  expect(waitWhenFull(24, 2, 15)).toEqual({ playing: 8, waiting: 16, minutes: 30 });
  expect(waitWhenFull(8, 2, 15)).toEqual({ playing: 8, waiting: 0, minutes: 0 });
});
