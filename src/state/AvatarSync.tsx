/** Keeps everyone's pictures current: yours and your friends'. Photos get short-lived private links. */
import { useEffect, useRef } from 'react';
import { hiddenPhotos, presetPic, setPic } from '../lib/avatars';
import { supabase } from '../lib/supabase';
import { useAccount } from './account';
import { useFriends } from './friends';
import { useLibrary } from './library';

const LINK_LIFETIME = 60 * 60; // seconds

export function AvatarSync() {
  const lib = useLibrary();
  const account = useAccount();
  const fr = useFriends();
  const me = account.userId;
  const links = useRef(new Map<string, { url: string; at: number }>()); // "userId:version" → link

  const people = [
    ...(me ? [{ id: me, choice: lib.avatar }] : []),
    ...fr.friends.map((f) => ({ id: f.id, choice: fr.libraryOf(f.id)?.avatar })),
  ];
  const key = JSON.stringify([lib.avatar, people.map((p) => [p.id, p.choice])]);

  useEffect(() => {
    // Designed avatars (and initials) right away.
    setPic('me', presetPic(lib.avatar));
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
        if (p.id === me) setPic('me', { url: l.url });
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
        apply();
      });
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  // Refresh links before they expire.
  useEffect(() => {
    const t = setInterval(() => links.current.clear(), (LINK_LIFETIME - 300) * 1000);
    return () => clearInterval(t);
  }, []);

  return null;
}
