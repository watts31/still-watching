import { useRef, useState } from 'react';
import { Avatar, initialsOf } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { AVATAR_COLORS, AVATAR_EMOJI, setPic, squarePhoto } from '../../lib/avatars';
import { supabase } from '../../lib/supabase';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';
import { useLibrary } from '../../state/library';

/** Pick a designed avatar (emoji + color), or upload a photo that only your friends can see. */
export function AvatarPicker({ onClose }: { onClose: () => void }) {
  const lib = useLibrary();
  const account = useAccount();
  const current = lib.avatar?.kind === 'preset' ? lib.avatar : undefined;
  const [emoji, setEmoji] = useState(current?.emoji ?? AVATAR_EMOJI[0]);
  const [color, setColor] = useState(current?.color ?? AVATAR_COLORS[0]);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const name = lib.name || 'You';

  const usePreset = () => {
    lib.setAvatar({ kind: 'preset', emoji, color });
    showToast('Avatar updated');
    onClose();
  };

  const upload = async (f: File) => {
    const me = account.userId;
    if (!me) return;
    setBusy(true);
    try {
      const blob = await squarePhoto(f);
      const { error } = await supabase.storage.from('avatars').upload(`${me}/avatar.jpg`, blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '3600' });
      if (error) throw new Error(error.message);
      // Show it right away while the private link is fetched.
      const local = URL.createObjectURL(blob);
      setPic('me', { url: local });
      setPic(me, { url: local });
      lib.setAvatar({ kind: 'photo', v: Date.now() });
      showToast('Photo updated. Only your friends can see it');
      onClose();
    } catch (e) {
      showToast(/bucket|policy|row-level|not found/i.test((e as Error).message) ? 'Photos aren’t set up yet. Run 07_avatars.sql in Supabase' : 'Couldn’t upload that photo. Try another one');
    } finally {
      setBusy(false);
    }
  };

  const removePhoto = async () => {
    if (account.userId) await supabase.storage.from('avatars').remove([`${account.userId}/avatar.jpg`]);
    lib.setAvatar(undefined);
    setPic('me', undefined);
    if (account.userId) setPic(account.userId, undefined);
    showToast('Back to your initials');
    onClose();
  };

  return (
    <Sheet title="Profile picture" onClose={onClose}>
      <div className="avatar-picker">
        <div className="avatar-picker__preview">
          <span className="avatar avatar--emoji" style={{ width: 88, height: 88, background: color, fontSize: 46 }} aria-hidden="true">
            {emoji}
          </span>
        </div>
        <div className="avatar-picker__emoji" role="radiogroup" aria-label="Avatar">
          {AVATAR_EMOJI.map((e) => (
            <button key={e} type="button" role="radio" aria-checked={emoji === e} className={emoji === e ? 'is-on' : undefined} onClick={() => setEmoji(e)}>
              {e}
            </button>
          ))}
        </div>
        <div className="avatar-picker__colors" role="radiogroup" aria-label="Color">
          {AVATAR_COLORS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={c} className={color === c ? 'is-on' : undefined} style={{ background: c }} onClick={() => setColor(c)} />
          ))}
        </div>
        <Button variant="primary" onClick={usePreset}>
          Use This Avatar
        </Button>

        <div className="avatar-picker__or">
          <span>or</span>
        </div>

        {account.session ? (
          <>
            <input
              ref={file}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) upload(f);
                e.target.value = '';
              }}
            />
            <Button variant="secondary" disabled={busy} icon={<Icon name="plus" size={18} strokeWidth={2.2} />} onClick={() => file.current?.click()}>
              {busy ? 'Uploading…' : 'Upload a Photo'}
            </Button>
            <p className="avatar-picker__note">Only your friends can see your photo. Keep it friendly; photos can be reported.</p>
          </>
        ) : (
          <p className="avatar-picker__note">Sign in to use a photo.</p>
        )}
        {lib.avatar && (
          <button type="button" className="section__link avatar-picker__reset" onClick={removePhoto}>
            <Avatar person={{ name, initials: initialsOf(lib.name), avatarColor: 'var(--avatar-3)' }} size={22} /> Use my initials instead
          </button>
        )}
      </div>
    </Sheet>
  );
}
