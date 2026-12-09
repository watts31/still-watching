/**
 * Phone notifications (Web Push). Off until you turn them on in Settings → Sharing & Alerts.
 * Each device that turns them on is saved in push_subscriptions with the kinds it wants;
 * the "notify" function sends them. Works on Android, and on iPhone once the app is on the home screen.
 */
import { supabase } from './supabase';

export type PushKind = 'message' | 'request' | 'suggestion' | 'pick';
export const PUSH_KINDS: { kind: PushKind; label: string; detail: string }[] = [
  { kind: 'message', label: 'Messages', detail: 'New chat messages (spoiler-tagged ones stay hidden)' },
  { kind: 'request', label: 'Friend requests', detail: 'When someone wants to be friends' },
  { kind: 'suggestion', label: 'Suggestions', detail: 'When a friend suggests something for you' },
  { kind: 'pick', label: 'Flick Picks', detail: 'When a friend starts a pick with you' },
];

/** The public half of the VAPID key pair (the private half lives only in Supabase secrets). */
const VAPID_PUBLIC = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) ?? 'BAohN0POGUN6jP_KlZ9uJcbHUbkYWgu1Sm_I7DAsoVQri1QLlkyTU-XnFcQi7ERwzGSLk7dXq47Qyu1znl7-hqA';

export const pushReady = Boolean(VAPID_PUBLIC);
export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
/** iPhone/iPad only allow notifications for apps added to the home screen. */
export const needsHomeScreen = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) && !(window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone);

const toBytes = (b64: string) => {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

async function registration() {
  return navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL).then((r) => r ?? navigator.serviceWorker.ready);
}

/** This device's current subscription, if notifications are on here. */
export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  const reg = await registration();
  return reg?.pushManager.getSubscription() ?? null;
}

const ON_KEY = 'still-watching.pushOn';
const remember = (on: boolean) => {
  try {
    if (on) localStorage.setItem(ON_KEY, '1');
    else localStorage.removeItem(ON_KEY);
  } catch {
    /* ignore */
  }
};

/**
 * Run on app open (signed in): phones sometimes refresh their notification registration behind the scenes,
 * which makes the saved one stop working. If notifications are on here, save the current one again
 * (making a new one if it vanished), so they keep arriving.
 */
export async function syncPush(kinds: PushKind[]): Promise<void> {
  try {
    if (!pushReady || !pushSupported() || localStorage.getItem(ON_KEY) !== '1' || Notification.permission !== 'granted') return;
    const reg = await registration();
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(VAPID_PUBLIC) }));
    const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
    await supabase
      .from('push_subscriptions')
      .upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, kinds, updated_at: new Date().toISOString() }, { onConflict: 'endpoint' });
  } catch {
    /* try again next time */
  }
}

/** Turn notifications on for this device. Returns an error message, or null. */
export async function enablePush(kinds: PushKind[]): Promise<string | null> {
  if (!pushReady) return 'Notifications aren’t set up yet.';
  if (!pushSupported()) return 'This browser can’t do notifications.';
  if (needsHomeScreen()) return 'On iPhone, add the app to your Home Screen first, then turn this on from there.';
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return 'Notifications are blocked. Allow them for this site in your browser’s settings.';
  try {
    const reg = await registration();
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(VAPID_PUBLIC) }));
    const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
    const { error } = await supabase
      .from('push_subscriptions')
      .upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, kinds, updated_at: new Date().toISOString() }, { onConflict: 'endpoint' });
    if (error) return 'Couldn’t save that. Is 16_push.sql set up?';
    remember(true);
    return null;
  } catch {
    return 'Couldn’t turn on notifications on this device.';
  }
}

/** Turn notifications off for this device. */
export async function disablePush(): Promise<void> {
  remember(false);
  const sub = await currentSubscription();
  if (!sub) return;
  await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  await sub.unsubscribe().catch(() => {});
}

/** Change which kinds this device gets. */
export async function setPushKinds(kinds: PushKind[]): Promise<void> {
  const sub = await currentSubscription();
  if (sub) await supabase.from('push_subscriptions').update({ kinds, updated_at: new Date().toISOString() }).eq('endpoint', sub.endpoint);
}

/** Tell the server something happened, so it can ping the people involved. Fire and forget. */
export function notify(kind: PushKind, args: { id?: string; ids?: string[]; title?: string }) {
  if (!pushReady) return;
  void (async () => {
    // The function's address depends on how it was named when deployed; use the first one that exists.
    for (const name of ['Notify', 'notify', 'rapid-endpoint']) {
      try {
        const { error } = await supabase.functions.invoke(name, { body: { kind, ...args } });
        const status = (error as { context?: { status?: number } } | null)?.context?.status;
        if (status !== 404) return;
      } catch {
        return;
      }
    }
  })();
}
