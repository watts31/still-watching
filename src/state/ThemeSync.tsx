import { useEffect } from 'react';
import { applyTheme } from '../lib/themes';
import { useAccount } from './account';
import { useLibrary } from './library';

/** Keeps the page's colors in step with your theme (Premium) or the default. */
export function ThemeSync() {
  const { premium } = useAccount();
  const lib = useLibrary();
  useEffect(() => {
    applyTheme(premium ? lib.theme : undefined, premium ? lib.background : undefined);
  }, [premium, lib.theme, lib.background]);
  return null;
}
