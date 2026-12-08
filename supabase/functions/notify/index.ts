// Still Watching? phone notifications.
// The database (push_targets, 17_push_targets.sql) decides who to notify, using the sender's own sign-in.
// This function just delivers. Secrets: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

webpush.setVapidDetails('https://watts31.github.io/still-watching/', Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    // Act as the person who sent it: their sign-in and the app's public key.
    const db = createClient(Deno.env.get('SUPABASE_URL')!, req.headers.get('apikey') ?? '', {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
      auth: { persistSession: false },
    });
    const { kind, id, ids, title } = await req.json();
    const { data, error } = await db.rpc('push_targets', { p_kind: kind, p_id: id ?? null, p_ids: ids ?? null, p_title: title ?? null });
    if (error) {
      console.error('push_targets failed', error.message);
      return json({ error: error.message }, 400);
    }
    const rows = (data ?? []) as { endpoint: string; p256dh: string; auth: string; title: string; body: string; url: string }[];
    console.log(`notify ${kind}: ${rows.length} devices`);
    let sent = 0;
    const errors: string[] = [];
    await Promise.all(
      rows.map(async (r) => {
        try {
          await webpush.sendNotification(
            { endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } },
            JSON.stringify({ title: r.title, body: r.body, url: r.url, tag: `${kind}:${r.url}` }),
            { TTL: 60 * 60 * 24 },
          );
          sent++;
        } catch (e) {
          const detail = `${(e as { statusCode?: number }).statusCode ?? ''} ${(e as { body?: string }).body ?? String(e)}`.slice(0, 300);
          console.error('push failed', detail);
          errors.push(detail);
        }
      }),
    );
    console.log(`sent ${sent}`);
    return json({ sent, errors });
  } catch (e) {
    console.error('notify crashed', String(e));
    return json({ error: String(e) }, 500);
  }
});
