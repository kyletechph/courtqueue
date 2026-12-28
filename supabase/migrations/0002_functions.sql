-- All queue decisions happen here, inside a transaction that locks the session row.
-- Two phones saving at the same moment are handled one after the other.

create function app_uid() returns uuid language plpgsql stable set search_path = public as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'Please sign in first'; end if;
  return u;
end $$;

create function is_host(s uuid, u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from sessions where id = s and host_id = u)
$$;

create function in_session(s uuid, u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from session_players where session_id = s and profile_id = u and status <> 'left')
      or is_host(s, u)
$$;

create function lock_session(s uuid) returns sessions language plpgsql security definer set search_path = public as $$
declare r sessions;
begin
  select * into r from sessions where id = s for update;
  if not found then raise exception 'Session not found'; end if;
  return r;
end $$;

create function notify_player(p uuid, k text, t text, b text, s uuid, m uuid default null) returns void
language sql security definer set search_path = public as $$
  insert into notifications (profile_id, kind, title, body, session_id, match_id) values (p, k, t, b, s, m)
$$;

-- New accounts get a profile automatically.
create function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, name)
  values (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 'New player'), 60));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- Solo players are matched up in the order they arrived.
create function pair_solos(s uuid) returns void language plpgsql security definer set search_path = public as $$
declare a queue_entries; b queue_entries;
begin
  loop
    select * into a from queue_entries where session_id = s and state = 'waiting' and player2 is null order by seq limit 1;
    exit when not found;
    select * into b from queue_entries where session_id = s and state = 'waiting' and player2 is null and id <> a.id order by seq limit 1;
    exit when not found;
    update queue_entries set player2 = b.player1 where id = a.id;
    update queue_entries set state = 'done' where id = b.id;
    perform notify_player(a.player1, 'partner', 'You have a partner', (select name from profiles where id = b.player1) || ' is playing with you.', s);
    perform notify_player(b.player1, 'partner', 'You have a partner', (select name from profiles where id = a.player1) || ' is playing with you.', s);
  end loop;
end $$;

-- Which two pairs play next?
-- 1. The longest waiting pair that has an opponent. Winners need winners and losers need losers.
--    A new pair prefers another new pair but takes the next pair in line, so new players are never skipped.
-- 2. Otherwise, winners or losers may play a new pair further back.
-- 3. If nobody is playing, the first two pairs, so a court never sits empty for good.
create function pick_next(s uuid, out entry_a uuid, out entry_b uuid) language plpgsql stable security definer set search_path = public as $$
begin
  select p.id, q.id into entry_a, entry_b
  from queue_entries p join queue_entries q on q.session_id = s and q.state = 'waiting' and q.player2 is not null and q.seq > p.seq and (q.side = p.side or p.side = 'new')
  where p.session_id = s and p.state = 'waiting' and p.player2 is not null
  order by p.seq, (q.side = p.side) desc, q.seq limit 1;
  if entry_a is not null then return; end if;

  select p.id, q.id into entry_a, entry_b
  from queue_entries p join queue_entries q on q.session_id = s and q.state = 'waiting' and q.player2 is not null and q.seq > p.seq
  where p.session_id = s and p.state = 'waiting' and p.player2 is not null
    and ('new' in (p.side, q.side)
         or not exists (select 1 from matches where session_id = s and status <> 'done'))
  order by p.seq, q.seq limit 1;
end $$;

create function fill_courts(s uuid) returns void language plpgsql security definer set search_path = public as $$
declare ses sessions; c int; x record; a queue_entries; b queue_entries; m uuid; p uuid;
begin
  select * into ses from sessions where id = s;
  perform pair_solos(s);
  if now() > ses.ends_at then return; end if; -- the session is over, so stop calling games
  for c in 1..ses.courts loop
    continue when exists (select 1 from matches where session_id = s and court = c and status <> 'done');
    select * into x from pick_next(s);
    exit when x.entry_a is null;
    update queue_entries set state = 'playing' where id in (x.entry_a, x.entry_b);
    select * into a from queue_entries where id = x.entry_a;
    select * into b from queue_entries where id = x.entry_b;
    insert into matches (session_id, court, entry_a, entry_b, a1, a2, b1, b2)
    values (s, c, a.id, b.id, a.player1, a.player2, b.player1, b.player2) returning id into m;
    foreach p in array array[a.player1, a.player2, b.player1, b.player2] loop
      perform notify_player(p, 'your_turn', 'Your turn: Court ' || c, 'Head over now. Tap to see who you''re playing.', s, m);
    end loop;
  end loop;
end $$;

-- Clubs and sessions -------------------------------------------------------

create function create_club(p_name text, p_sport sport, p_venue uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare u uuid := app_uid(); c uuid;
begin
  insert into clubs (name, sport, venue_id, created_by) values (trim(p_name), p_sport, p_venue, u) returning id into c;
  insert into club_members (club_id, profile_id, role) values (c, u, 'host');
  return c;
end $$;

create function join_club(p_club uuid) returns void language sql security definer set search_path = public as $$
  insert into club_members (club_id, profile_id) values (p_club, app_uid()) on conflict do nothing
$$;

create function create_session(p_club uuid, p_name text, p_starts timestamptz, p_ends timestamptz, p_courts int,
  p_limit int, p_minutes int, p_fee int, p_format match_format) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := app_uid(); s uuid;
begin
  if not exists (select 1 from club_members where club_id = p_club and profile_id = u and role = 'host') then
    raise exception 'Only a club host can create sessions';
  end if;
  insert into sessions (club_id, host_id, name, starts_at, ends_at, courts, player_limit, minutes_per_game, fee, format)
  values (p_club, u, trim(p_name), p_starts, p_ends, p_courts, p_limit, p_minutes, p_fee, p_format) returning id into s;
  insert into notifications (profile_id, kind, title, body, session_id)
  select profile_id, 'new_session', 'New session in your club', trim(p_name), s from club_members where club_id = p_club and profile_id <> u;
  return s;
end $$;

create function join_session(p_session uuid) returns player_status language plpgsql security definer set search_path = public as $$
declare u uuid := app_uid(); ses sessions; cur player_status; taken int; st player_status;
begin
  ses := lock_session(p_session);
  select status into cur from session_players where session_id = p_session and profile_id = u;
  if cur is not null and cur <> 'left' then return cur; end if;
  select count(*) into taken from session_players where session_id = p_session and status in ('going', 'here');
  st := case when taken < ses.player_limit then 'going' else 'waitlist' end::player_status;
  insert into session_players (session_id, profile_id, status) values (p_session, u, st)
  on conflict (session_id, profile_id) do update set status = excluded.status, paused = false, joined_at = clock_timestamp();
  return st;
end $$;

-- Takes a player out of the line. Their partner keeps the pair's place and waits for a new partner.
create function leave_line(s uuid, u uuid) returns void language plpgsql security definer set search_path = public as $$
declare e queue_entries;
begin
  select * into e from queue_entries where session_id = s and state in ('waiting', 'playing') and u in (player1, player2);
  if not found then return; end if;
  if e.state = 'playing' then raise exception 'Finish the game on court first'; end if;
  if e.player2 is null then update queue_entries set state = 'done' where id = e.id;
  else update queue_entries set player1 = case when player1 = u then player2 else player1 end, player2 = null where id = e.id;
  end if;
end $$;

create function drop_player(s uuid, u uuid) returns void language plpgsql security definer set search_path = public as $$
declare was player_status; nxt uuid;
begin
  select status into was from session_players where session_id = s and profile_id = u;
  if was is null or was = 'left' then return; end if;
  perform leave_line(s, u);
  update session_players set status = 'left', paused = false where session_id = s and profile_id = u;
  if was in ('going', 'here') then
    select profile_id into nxt from session_players where session_id = s and status = 'waitlist' order by joined_at limit 1;
    if nxt is not null then
      update session_players set status = 'going' where session_id = s and profile_id = nxt;
      perform notify_player(nxt, 'spot_open', 'A spot opened up', 'You''re in for ' || (select name from sessions where id = s) || '.', s);
    end if;
  end if;
  perform fill_courts(s);
end $$;

create function leave_session(p_session uuid) returns void language plpgsql security definer set search_path = public as $$
begin perform lock_session(p_session); perform drop_player(p_session, app_uid()); end $$;

create function remove_player(p_session uuid, p_player uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform lock_session(p_session);
  if not is_host(p_session, app_uid()) then raise exception 'Only the host can do that'; end if;
  perform drop_player(p_session, p_player);
end $$;

-- "I'm here" ----------------------------------------------------------------

create function check_in(p_session uuid) returns void language plpgsql security definer set search_path = public as $$
declare u uuid := app_uid(); ses sessions; st player_status;
begin
  ses := lock_session(p_session);
  select status into st from session_players where session_id = p_session and profile_id = u;
  if st is null or st = 'left' then raise exception 'Join the session first'; end if;
  if st = 'waitlist' then raise exception 'You are still on the waitlist'; end if;
  if st = 'here' then return; end if;
  if now() > ses.ends_at then raise exception 'This session has ended'; end if;
  update session_players set status = 'here', paused = false where session_id = p_session and profile_id = u;
  insert into queue_entries (session_id, player1) values (p_session, u);
  perform fill_courts(p_session);
end $$;

create function set_paused(p_session uuid, p_player uuid, p_paused boolean) returns void language plpgsql security definer set search_path = public as $$
declare u uuid := app_uid(); cur session_players;
begin
  perform lock_session(p_session);
  if u <> p_player and not is_host(p_session, u) then raise exception 'Only the host can do that'; end if;
  select * into cur from session_players where session_id = p_session and profile_id = p_player;
  if cur.status is distinct from 'here' then raise exception 'That player is not checked in'; end if;
  if cur.paused = p_paused then return; end if;
  if p_paused then perform leave_line(p_session, p_player);
  else insert into queue_entries (session_id, player1) values (p_session, p_player);
  end if;
  update session_players set paused = p_paused where session_id = p_session and profile_id = p_player;
  perform fill_courts(p_session);
end $$;

create function set_paid(p_session uuid, p_player uuid, p_paid boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_host(p_session, app_uid()) then raise exception 'Only the host can do that'; end if;
  update session_players set paid = p_paid where session_id = p_session and profile_id = p_player;
end $$;

create function set_format(p_session uuid, p_format match_format) returns void language plpgsql security definer set search_path = public as $$
begin
  perform lock_session(p_session);
  if not is_host(p_session, app_uid()) then raise exception 'Only the host can do that'; end if;
  update sessions set format = p_format where id = p_session;
end $$;

-- Games ----------------------------------------------------------------------

create function on_my_way(p_match uuid) returns void language plpgsql security definer set search_path = public as $$
declare u uuid := app_uid();
begin
  update matches set on_my_way = array_append(on_my_way, u)
  where id = p_match and status = 'called' and u in (a1, a2, b1, b2) and not u = any (on_my_way);
end $$;

create function start_match(p_match uuid) returns void language plpgsql security definer set search_path = public as $$
declare u uuid := app_uid(); m matches;
begin
  select * into m from matches where id = p_match for update;
  if not found then raise exception 'Game not found'; end if;
  if u not in (m.a1, m.a2, m.b1, m.b2) and not is_host(m.session_id, u) then raise exception 'You are not in this game'; end if;
  if m.status = 'called' then update matches set status = 'playing', started_at = clock_timestamp() where id = p_match; end if;
end $$;

-- Someone was called but is not at the court. The game is cancelled, the other three keep
-- their places, and the missing player is put on a break.
create function no_show(p_match uuid, p_player uuid) returns void language plpgsql security definer set search_path = public as $$
declare m matches;
begin
  select * into m from matches where id = p_match;
  if not found then raise exception 'Game not found'; end if;
  perform lock_session(m.session_id);
  if not is_host(m.session_id, app_uid()) then raise exception 'Only the host can do that'; end if;
  select * into m from matches where id = p_match for update;
  if not found or m.status <> 'called' then raise exception 'That game has already started'; end if;
  if p_player not in (m.a1, m.a2, m.b1, m.b2) then raise exception 'That player is not in this game'; end if;
  delete from matches where id = p_match;
  update queue_entries set state = 'waiting' where id in (m.entry_a, m.entry_b);
  perform leave_line(m.session_id, p_player);
  update session_players set paused = true where session_id = m.session_id and profile_id = p_player;
  perform fill_courts(m.session_id);
end $$;

create function requeue(e uuid, new_side queue_side, to_front boolean default false) returns void language sql security definer set search_path = public as $$
  update queue_entries q set state = 'waiting', side = new_side,
    seq = case when to_front then (select coalesce(min(seq), 0) - 1 from queue_entries where session_id = q.session_id and state = 'waiting') else nextval('queue_seq') end
  where id = e
$$;

create function save_score(p_match uuid, p_a int, p_b int) returns void language plpgsql security definer set search_path = public as $$
declare u uuid := app_uid(); m matches; ses sessions; win uuid; lose uuid;
begin
  select * into m from matches where id = p_match;
  if not found then raise exception 'Game not found'; end if;
  ses := lock_session(m.session_id);
  select * into m from matches where id = p_match for update;
  if u not in (m.a1, m.a2, m.b1, m.b2) and not is_host(m.session_id, u) then raise exception 'You are not in this game'; end if;
  if m.status = 'done' then raise exception 'This score was already saved'; end if;
  if p_a is null or p_b is null or p_a = p_b then raise exception 'A game needs a winner'; end if;
  update matches set status = 'done', score_a = p_a, score_b = p_b, started_at = coalesce(started_at, called_at), ended_at = clock_timestamp() where id = p_match;
  win := case when p_a > p_b then m.entry_a else m.entry_b end;
  lose := case when p_a > p_b then m.entry_b else m.entry_a end;
  if ses.format = 'winners_losers' then
    perform requeue(win, 'winners'); perform requeue(lose, 'losers');
  elsif ses.format = 'fixed' then
    perform requeue(win, 'new'); perform requeue(lose, 'new');
  elsif ses.format = 'stay_on' then
    perform requeue(win, 'new', true); perform requeue(lose, 'new');
  else -- mix: everyone swaps partners
    update queue_entries set state = 'done' where id in (win, lose);
    insert into queue_entries (session_id, player1, player2) values (m.session_id, m.a1, m.b1);
    insert into queue_entries (session_id, player1, player2) values (m.session_id, m.a2, m.b2);
  end if;
  perform fill_courts(m.session_id);
end $$;

create function edit_score(p_match uuid, p_a int, p_b int) returns void language plpgsql security definer set search_path = public as $$
declare m matches; flipped boolean;
begin
  select * into m from matches where id = p_match;
  if not found then raise exception 'Game not found'; end if;
  perform lock_session(m.session_id);
  if not is_host(m.session_id, app_uid()) then raise exception 'Only the host can do that'; end if;
  select * into m from matches where id = p_match for update;
  if m.status <> 'done' then raise exception 'Save the score first'; end if;
  if p_a is null or p_b is null or p_a = p_b then raise exception 'A game needs a winner'; end if;
  flipped := (p_a > p_b) <> (m.score_a > m.score_b);
  update matches set score_a = p_a, score_b = p_b where id = p_match;
  -- If the winner changed and both pairs are still in line from that game, swap their sides.
  if flipped
     and not exists (select 1 from matches x where x.called_at > m.called_at
       and (x.entry_a in (m.entry_a, m.entry_b) or x.entry_b in (m.entry_a, m.entry_b)))
     and (select count(*) from queue_entries where id in (m.entry_a, m.entry_b) and state = 'waiting' and side in ('winners', 'losers')) = 2 then
    update queue_entries set side = case side when 'winners' then 'losers' else 'winners' end::queue_side where id in (m.entry_a, m.entry_b);
    perform fill_courts(m.session_id);
  end if;
end $$;

-- People -----------------------------------------------------------------------

create function send_message(p_session uuid, p_body text) returns void language plpgsql security definer set search_path = public as $$
declare u uuid := app_uid();
begin
  if not in_session(p_session, u) then raise exception 'Join the session to chat'; end if;
  insert into messages (session_id, profile_id, body) values (p_session, u, trim(p_body));
end $$;

create function invite_player(p_session uuid, p_player uuid) returns void language plpgsql security definer set search_path = public as $$
declare u uuid := app_uid();
begin
  if u = p_player then raise exception 'You cannot invite yourself'; end if;
  if not in_session(p_session, u) then raise exception 'Join the session first'; end if;
  insert into invites values (p_session, u, p_player) on conflict do nothing;
  if found then
    perform notify_player(p_player, 'invite', (select name from profiles where id = u) || ' invited you to play',
      (select name from sessions where id = p_session), p_session);
  end if;
end $$;

create function player_stats(p_player uuid) returns table (wins int, losses int) language sql stable security definer set search_path = public as $$
  select count(*) filter (where won)::int, count(*) filter (where not won)::int
  from (select (p_player in (a1, a2)) = (score_a > score_b) as won from matches
        where status = 'done' and p_player in (a1, a2, b1, b2)
          and (p_player = auth.uid() or (select show_record from profiles where id = p_player))) x
$$;

create function club_ranking(p_club uuid) returns table (profile_id uuid, name text, wins int, losses int)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, count(*) filter (where r.won)::int, count(*) filter (where not r.won)::int
  from matches m join sessions s on s.id = m.session_id and s.club_id = p_club
  cross join lateral (values (m.a1, m.score_a > m.score_b), (m.a2, m.score_a > m.score_b), (m.b1, m.score_b > m.score_a), (m.b2, m.score_b > m.score_a)) r (pid, won)
  join profiles p on p.id = r.pid
  where m.status = 'done' and p.show_record and exists (select 1 from club_members where club_id = p_club and club_members.profile_id = auth.uid())
  group by p.id, p.name having count(*) >= 10
  order by count(*) filter (where r.won)::float / count(*) desc, count(*) desc
$$;

create function save_push_token(p_token text) returns void language sql security definer set search_path = public as $$
  insert into push_tokens (token, profile_id) values (p_token, app_uid())
  on conflict (token) do update set profile_id = excluded.profile_id
$$;

-- Signing out stops alerts on that phone.
create function remove_push_token(p_token text) returns void language sql security definer set search_path = public as $$
  delete from push_tokens where token = p_token and profile_id = app_uid()
$$;
