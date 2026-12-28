// Sends a phone alert for every new row in "notifications".
// Called by a Supabase Database Webhook. See README, step 5.
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const secret = Deno.env.get('PUSH_WEBHOOK_SECRET');

Deno.serve(async (req) => {
  // Without this check, anyone who finds the address could send alerts to your players.
  if (!secret || req.headers.get('x-webhook-secret') !== secret) return new Response('Not allowed', { status: 401 });

  const { record: n } = await req.json();
  if (!n?.profile_id) return new Response('Nothing to send');
  const { data: tokens, error } = await db.from('push_tokens').select('token').eq('profile_id', n.profile_id);
  if (error) return new Response(error.message, { status: 500 });
  if (!tokens.length) return new Response('No phones registered');

  const urgent = n.kind === 'your_turn';
  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(tokens.map(({ token }) => ({
      to: token, title: n.title, body: n.body, sound: 'default', channelId: 'your-turn',
      priority: urgent ? 'high' : 'default', ttl: urgent ? 600 : 86400,
      data: { session: n.session_id, match: n.match_id },
    }))),
  });
  if (!res.ok) return new Response(await res.text(), { status: 502 });

  // Forget phones that removed the app.
  const { data } = await res.json();
  const gone = tokens.filter((_, i) => data?.[i]?.details?.error === 'DeviceNotRegistered').map((t) => t.token);
  if (gone.length) await db.from('push_tokens').delete().in('token', gone);
  return new Response('Sent');
});
