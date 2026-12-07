/**
 * Profile pictures everywhere in the app. Each person's picture is either a designed avatar (an
 * emoji on a color) or a photo. Photos are private: the app asks for short-lived links to your own
 * photo and your friends' photos only. Anything you've reported is hidden for you.
 */
import { useSyncExternalStore } from 'react';
import type { AvatarChoice } from '../data/types';

export const AVATAR_EMOJI = ['🍿', '📺', '🎬', '🎞️', '🛋️', '👻', '🦊', '🐼', '🐙', '🦖', '🌵', '🚀', '🎧', '🍕', '☕', '🌙'];
export const AVATAR_COLORS = ['#4f7dff', '#3ecf8e', '#e8bf4f', '#ff6b6b', '#b07cff', '#ff9f43', '#2ec4d6', '#e85d9e'];

export interface Pic {
  emoji?: string;
  color?: string;
  url?: string;
}

// Remembered between visits, so pictures show instantly on open instead of initials first.
const CACHE_KEY = 'still-watching.avatar-cache';
const pics = new Map<string, Pic>(
  (() => {
    try {
      return Object.entries(JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as Record<string, Pic>);
    } catch {
      return [];
    }
  })(),
);
let saveTimer: ReturnType<typeof setTimeout> | undefined;
const persist = () => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(pics)));
    } catch {
      /* full or private mode: fine, just not remembered */
    }
  }, 300);
};
let version = 0;
const listeners = new Set<() => void>();
const bump = () => {
  version++;
  listeners.forEach((fn) => fn());
};

/** Set what someone's avatar looks like (undefined = initials). */
export function setPic(userId: string, pic: Pic | undefined) {
  const before = JSON.stringify(pics.get(userId) ?? null);
  if (pic) pics.set(userId, pic);
  else pics.delete(userId);
  if (JSON.stringify(pic ?? null) !== before) {
    bump();
    persist();
  }
}

export const presetPic = (c: AvatarChoice | undefined): Pic | undefined => (c?.kind === 'preset' ? { emoji: c.emoji, color: c.color } : undefined);

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

/** Someone's picture, kept up to date. */
export function usePic(userId?: string): Pic | undefined {
  useSyncExternalStore(subscribe, () => version, () => version);
  return userId ? pics.get(userId) : undefined;
}

/* Reported photos: hidden for you right away. */
const HIDDEN_KEY = 'still-watching.hidden-photos';
export const hiddenPhotos = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
};
export const hidePhoto = (userId: string) => {
  try {
    localStorage.setItem(HIDDEN_KEY, JSON.stringify([...new Set([...hiddenPhotos(), userId])]));
  } catch {
    /* ignore */
  }
  const p = pics.get(userId);
  if (p?.url) setPic(userId, undefined);
};

/** Shrink a photo on the phone before uploading: a 320px square, cropped to the middle. */
export async function squarePhoto(file: File, size = 320): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
  bmp.close?.();
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Could not read that photo'))), 'image/jpeg', 0.85));
}
