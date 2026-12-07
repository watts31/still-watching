/** Keeps everyone's pictures current: yours and your friends'. Photos get short-lived private links. */
import { useEffect, useRef } from 'react';
import { hiddenPhotos, presetPic, setPic } from '../lib/avatars';
import { supabase } from '../lib/supabase';
import { useAccount } from './account';
import { useFriends } from './friends';
import { useLibrary } from './library';

// Links last a week and are remembered between visits: the same link means your phone can reuse the
// photo it already downloaded, so pictures appear instantly.
const LINK_LIFETIME = 7 * 24 * 60 * 60; // seconds
const LINKS_KEY = 'still-watching.avatar-links';
const loadLinks = () => {
  try {
    return new Map(Object.entries(JSON.parse(localStorage.getItem(LINKS_KEY) ?? '{}') as Record<string, { url: string; at: number }>));
  } catch {
    return new Map<string, { url: string; at: number }>();
  }
};
const saveLinks = (m: Map<string, { url: string; at: number }>) => {
  try {
    localStorage.setItem(LINKS_KEY, JSON.stringify(Object.fromEntries([...m].slice(-60))));
  } catch {
    /* fine */
  }
};

/** Your own photo, kept as a small picture on the phone so it never flickers. */
async function keepLocal(url: string) {
  try {
    const blob = await (await fetch(url)).blob();
    if (blob.size > 200_000) return url;
    return await new Promise<string>((res) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result));
      r.onerror = () => res(url);
      r.readAsDataURL(blob);
    });
  } catch {
    return url;
  }
}

export function AvatarSync() {
  const lib = useLibrary();
  const account = useAccount();
  const fr = useFriends();
  const me = account.userId;
  const links = useRef(loadLinks()); // "userId:version" → link
  const mine = useRef<string | null>(null); // "version" of your photo already kept on the phone

  const people = [
    ...(me ? [{ id: me, choice: lib.avatar }] : []),
    ...fr.friends.map((f) => ({ id: f.id, choice: fr.libraryOf(f.id)?.avatar })),
  ];
  const key = JSON.stringify([lib.avatar, people.map((p) => [p.id, p.choice])]);

  useEffect(() => {
    // Designed avatars (and initials) right away. (A photo stays as it was until its link is ready.)
    if (lib.avatar?.kind !== 'photo') setPic('me', presetPic(lib.avatar));
    for (const p of people) if (p.choice?.kind !== 'photo') setPic(p.id, presetPic(p.choice));

    // Photos: ask for links we don't have (or that are about to expire).
    const hidden = hiddenPhotos();
    const photos = people.filter((p) => p.choice?.kind === 'photo' && !(hidden.includes(p.id) && p.id !== me));
    const now = Date.now();
    const need = photos.filter((p) => {
      const l = links.current.get(`${p.id}:${(p.choice as { v: number }).v}`);
      return !l || now - l.at > (LINK_LIFETIME - 300) * 1000;
    });
    const apply = () => {
      for (const p of photos) {
        const l = links.current.get(`${p.id}:${(p.choice as { v: number }).v}`);
        if (!l) continue;
        setPic(p.id, { url: l.url });
        if (p.id === me) {
          const v = String((p.choice as { v: number }).v);
          if (mine.current !== v) {
            mine.current = v;
            keepLocal(l.url).then((local) => setPic('me', { url: local }));
          }
        }
      }
    };
    if (!need.length) return apply();
    supabase.storage
      .from('avatars')
      .createSignedUrls(
        need.map((p) => `${p.id}/avatar.jpg`),
        LINK_LIFETIME,
      )
      .then(({ data }) => {
        for (const p of need) {
          const hit = (data ?? []).find((d) => d.path === `${p.id}/avatar.jpg`);
          if (hit?.signedUrl) links.current.set(`${p.id}:${(p.choice as { v: number }).v}`, { url: `${hit.signedUrl}&v=${(p.choice as { v: number }).v}`, at: Date.now() });
        }
        saveLinks(links.current);
        apply();
      });
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps


  return null;
}
