// The guest identity of online play (no password): a random token made once and kept in localStorage. The server keys the
// player by a hash of it and seeds its 10 starter decks the first time it sees it. Clearing the site data starts a new guest.

const KEY = "starci-league.guest-token";

/** 32 random URL-safe characters (crypto.getRandomValues, ~190 bits). */
const freshToken = (): string => {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b & 63]).join("");
};

let memo: string | null = null;

/** This browser's guest token, made and stored on first use (kept in memory only when storage is blocked). */
export const guestToken = (): string => {
  if (memo) return memo;
  try {
    const stored = localStorage.getItem(KEY);
    if (stored && /^[A-Za-z0-9_-]{16,128}$/.test(stored)) return (memo = stored);
  } catch {
    // storage blocked (private mode): a token for this session only
  }
  memo = freshToken();
  try {
    localStorage.setItem(KEY, memo);
  } catch {
    // ignore
  }
  return memo;
};

/** The deck id picked last time (the deck-pick screen starts on it). */
export const lastDeckId = (): string | null => {
  try {
    return localStorage.getItem(`${KEY}.deck`);
  } catch {
    return null;
  }
};

export const rememberDeck = (id: string): void => {
  try {
    localStorage.setItem(`${KEY}.deck`, id);
  } catch {
    // ignore
  }
};
