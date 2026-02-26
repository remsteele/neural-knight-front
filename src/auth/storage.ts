const TOKENS_KEY = "neural_knight_tokens";
const USER_KEY = "neural_knight_user";

export interface StoredTokens {
  accessToken: string | null;
  refreshToken: string | null;
}

function safeParse<T>(value: string | null): T | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export function loadTokens(): StoredTokens {
  const parsed = safeParse<StoredTokens>(localStorage.getItem(TOKENS_KEY));
  return {
    accessToken: parsed?.accessToken ?? null,
    refreshToken: parsed?.refreshToken ?? null,
  };
}

export function saveTokens(tokens: StoredTokens) {
  localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens));
}

export function clearTokens() {
  localStorage.removeItem(TOKENS_KEY);
}

export function loadUser<T = unknown>() {
  return safeParse<T>(localStorage.getItem(USER_KEY));
}

export function saveUser(user: unknown) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearUser() {
  localStorage.removeItem(USER_KEY);
}
