-- Signed-in people can read what they need. Nobody writes to tables directly,
-- except their own profile details and marking their own alerts as read.

do $$ declare t text; begin
  foreach t in array array['profiles','venues','clubs','club_members','sessions','session_players','queue_entries','matches','messages','notifications','invites','push_tokens'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
  end loop;
end $$;

grant select on profiles, venues, clubs, club_members, sessions, session_players, queue_entries, matches, messages, notifications to authenticated;
grant update (name, level, side, days, show_record) on profiles to authenticated;
grant update (read) on notifications to authenticated;

create policy "read profiles" on profiles for select to authenticated using (true);
create policy "edit own profile" on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "read venues" on venues for select to authenticated using (true);
create policy "read clubs" on clubs for select to authenticated using (true);
create policy "read members" on club_members for select to authenticated using (true);
create policy "read sessions" on sessions for select to authenticated using (true);
-- The paid column is visible only to people in the same session.
create policy "read players" on session_players for select to authenticated using (in_session(session_id, auth.uid()) or profile_id = auth.uid());
create policy "read queue" on queue_entries for select to authenticated using (in_session(session_id, auth.uid()));
create policy "read matches" on matches for select to authenticated using (in_session(session_id, auth.uid()) or auth.uid() in (a1, a2, b1, b2));
create policy "read chat" on messages for select to authenticated using (in_session(session_id, auth.uid()));
create policy "read own alerts" on notifications for select to authenticated using (profile_id = auth.uid());
create policy "mark own alerts" on notifications for update to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- Player counts for sessions you have not joined yet, without exposing names.
create function session_counts(p_sessions uuid[]) returns table (session_id uuid, going int, waitlist int)
language sql stable security definer set search_path = public as $$
  select session_id, count(*) filter (where status in ('going', 'here'))::int, count(*) filter (where status = 'waitlist')::int
  from session_players where session_id = any (p_sessions) group by session_id
$$;

-- Lock every function, then open only the ones the app calls.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  is_host(uuid, uuid), in_session(uuid, uuid), session_counts(uuid[]), create_club(text, sport, uuid), join_club(uuid),
  create_session(uuid, text, timestamptz, timestamptz, int, int, int, int, match_format),
  join_session(uuid), leave_session(uuid), remove_player(uuid, uuid), check_in(uuid), set_paused(uuid, uuid, boolean),
  set_paid(uuid, uuid, boolean), set_format(uuid, match_format), on_my_way(uuid), start_match(uuid), no_show(uuid, uuid),
  save_score(uuid, int, int), edit_score(uuid, int, int), send_message(uuid, text), invite_player(uuid, uuid),
  player_stats(uuid), club_ranking(uuid), save_push_token(text), remove_push_token(text)
to authenticated;

-- Live updates
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table session_players, queue_entries, matches, messages, notifications, sessions;
  end if;
end $$;
