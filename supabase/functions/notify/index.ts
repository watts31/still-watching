// Still Watching? phone notifications.
// The app calls this right after you send a message, a friend request, a suggestion or start a Flick Pick.
// It checks you really did that (using the database, not what the app claims), then pings the other
// people's phones that turned notifications on for that kind. Blocked people are never notified.
//
// Secrets (Edge Functions → Secrets): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY. SUPABASE_URL and
// SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

webpush.setVapidDetails('https://watts31.github.io/still-watching/', Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);
// Supabase provides its own server key to functions: the older name, or the newer "secret keys" list.
const serverKey = (() => {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>;
    return keys.default ?? Object.values(keys)[0] ?? '';
  } catch {
    return Deno.env.get('SUPABASE_SECRET_KEY') ?? '';
  }
})();
const db = createClient(Deno.env.get('SUPABASE_URL')!, serverKey, { auth: { persistSession: false } });
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: who } = await db.auth.getUser(token);
    const me = who.user?.id;
    if (!me) return json({ error: 'Sign in first' }, 401);

    const { kind, id, ids, title: titleIn } = (await req.json()) as { kind: string; id?: string; ids?: string[]; title?: string };
    const { data: prof } = await db.from('profiles').select('name').eq('id', me).maybeSingle();
    const name = clip(prof?.name || 'A friend', 40);

    let to: string[] = [];
    let title = 'Still Watching?';
    let body = '';
    let url = '#/';

    if (kind === 'request' && id) {
      const { data } = await db.from('friendships').select('addressee').eq('requester', me).eq('addressee', id).eq('status', 'pending').maybeSingle();
      if (data) to = [id];
      title = 'New friend request';
      body = `${name} wants to be friends`;
      url = '#/friends';
    } else if (kind === 'suggestion' && ids?.length) {
      const { data } = await db.from('recommendations').select('to_user').in('id', ids.slice(0, 20)).eq('from_user', me);
      to = (data ?? []).map((r) => r.to_user);
      title = `${name} has a suggestion`;
      body = titleIn ? `You should watch ${clip(titleIn, 80)}` : 'Something for you to watch';
      url = `#/swap/${me}`;
    } else if (kind === 'message' && id) {
      const { data: m } = await db.from('messages').select('conversation_id, body, spoiler, title_id').eq('id', id).eq('sender', me).maybeSingle();
      if (m) {
        const { data: members } = await db.from('conversation_members').select('user_id').eq('conversation_id', m.conversation_id).neq('user_id', me);
        to = (members ?? []).map((r) => r.user_id);
        const { data: conv } = await db.from('conversations').select('name, is_direct').eq('id', m.conversation_id).maybeSingle();
        title = conv && !conv.is_direct && conv.name ? `${name} · ${clip(conv.name, 40)}` : name;
        body = m.spoiler ? 'Sent a message with a spoiler. Open to read' : clip(m.body, 140);
        url = `#/chat/${m.conversation_id}`;
      }
    } else if (kind === 'pick' && id) {
      const { data: p } = await db.from('picks').select('id').eq('id', id).eq('created_by', me).maybeSingle();
      if (p) {
        const { data: members } = await db.from('pick_members').select('user_id').eq('pick_id', id).neq('user_id', me);
        to = (members ?? []).map((r) => r.user_id);
      }
      title = `${name} started a Flick Pick`;
      body = 'Swipe to help pick what to watch';
      url = `#/pick/${id}`;
    } else {
      return json({ error: 'Unknown notification' }, 400);
    }

    // Never notify someone who blocked you (or whom you blocked).
    const { data: blocks } = await db.from('blocks').select('blocker, blocked').or(`blocker.eq.${me},blocked.eq.${me}`);
    const blocked = new Set((blocks ?? []).map((b) => (b.blocker === me ? b.blocked : b.blocker)));
    to = [...new Set(to)].filter((u) => u !== me && !blocked.has(u));
    console.log(`notify ${kind} from ${me} → ${to.length} people`);
    if (!to.length) return json({ sent: 0, reason: 'nobody to notify' });

    const { data: subs } = await db.from('push_subscriptions').select('endpoint, p256dh, auth').in('user_id', to).contains('kinds', [kind]);
    const payload = JSON.stringify({ title, body, url, tag: `${kind}:${url}` });
    console.log(`devices with ${kind} on: ${(subs ?? []).length}`);
    let sent = 0;
    const errors: string[] = [];
    await Promise.all(
      (subs ?? []).map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 24 });
          sent++;
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          const detail = `${code ?? ''} ${(e as { body?: string }).body ?? String(e)}`.slice(0, 300);
          console.error('push failed', detail);
          errors.push(detail);
          // The phone turned notifications off or the app was removed: forget that device.
          if (code === 404 || code === 410) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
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
