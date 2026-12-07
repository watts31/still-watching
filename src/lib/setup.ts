/** Where someone is in first-time setup, kept on the phone so it survives the sign-in round trip. */
const KEY = 'still-watching.setup';
const CARD_KEY = 'still-watching.setupCardHidden';

export const SETUP_STEPS = ['account', 'you', 'focus', 'services', 'shows', 'movies', 'friends', 'done'] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];

export const setupInProgress = (): SetupStep | null => {
  try {
    const v = localStorage.getItem(KEY);
    return v && (SETUP_STEPS as readonly string[]).includes(v) ? (v as SetupStep) : null;
  } catch {
    return null;
  }
};
export const saveSetupStep = (step: SetupStep | null) => {
  try {
    if (step) localStorage.setItem(KEY, step);
    else localStorage.removeItem(KEY);
  } catch {
    /* fine */
  }
};
export const setupCardHidden = () => {
  try {
    return localStorage.getItem(CARD_KEY) === '1';
  } catch {
    return false;
  }
};
export const hideSetupCard = () => {
  try {
    localStorage.setItem(CARD_KEY, '1');
  } catch {
    /* fine */
  }
};
