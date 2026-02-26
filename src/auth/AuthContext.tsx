import {
  createContext,
  PropsWithChildren,
  useContext,
  useMemo,
  useState,
} from "react";
import { apiClient, setApiAccessToken } from "../api/client";
import { LoginRequest, RegisterRequest } from "../api/types";
import {
  clearTokens,
  clearUser,
  loadTokens,
  loadUser,
  saveTokens,
  saveUser,
} from "./storage";
import { extractAuthBundle } from "./tokenUtils";

interface AuthContextValue {
  accessToken: string | null;
  refreshToken: string | null;
  user: unknown;
  isAuthenticated: boolean;
  login: (payload: LoginRequest) => Promise<unknown>;
  register: (payload: RegisterRequest) => Promise<unknown>;
  refreshSession: () => Promise<unknown>;
  fetchMe: () => Promise<unknown>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  clearSession: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren) {
  const [accessToken, setAccessToken] = useState<string | null>(() => {
    const tokens = loadTokens();
    setApiAccessToken(tokens.accessToken);
    return tokens.accessToken;
  });

  const [refreshToken, setRefreshToken] = useState<string | null>(() => {
    return loadTokens().refreshToken;
  });

  const [user, setUser] = useState<unknown>(() => loadUser());

  const persistTokens = (nextAccess: string | null, nextRefresh: string | null) => {
    setAccessToken(nextAccess);
    setRefreshToken(nextRefresh);
    setApiAccessToken(nextAccess);
    saveTokens({ accessToken: nextAccess, refreshToken: nextRefresh });
  };

  const applyAuthPayload = (payload: unknown) => {
    const parsed = extractAuthBundle(payload);
    const nextAccess = parsed.accessToken ?? accessToken;
    const nextRefresh = parsed.refreshToken ?? refreshToken;

    persistTokens(nextAccess, nextRefresh);

    if (parsed.user) {
      setUser(parsed.user);
      saveUser(parsed.user);
    }
  };

  const clearSession = () => {
    persistTokens(null, null);
    setUser(null);
    clearTokens();
    clearUser();
  };

  const login = async (payload: LoginRequest) => {
    const response = await apiClient.login(payload);
    applyAuthPayload(response);
    return response;
  };

  const register = async (payload: RegisterRequest) => {
    const response = await apiClient.register(payload);
    applyAuthPayload(response);
    return response;
  };

  const refreshSession = async () => {
    if (!refreshToken) {
      throw new Error("No refresh token stored. Please log in again.");
    }

    const response = await apiClient.refresh({ refresh_token: refreshToken });
    applyAuthPayload(response);
    return response;
  };

  const fetchMe = async () => {
    const response = await apiClient.me();
    setUser(response);
    saveUser(response);
    return response;
  };

  const logout = async () => {
    try {
      if (refreshToken) {
        await apiClient.logout({ refresh_token: refreshToken });
      }
    } finally {
      clearSession();
    }
  };

  const logoutAll = async () => {
    try {
      await apiClient.logoutAll();
    } finally {
      clearSession();
    }
  };

  const value = useMemo<AuthContextValue>(
    () => ({
      accessToken,
      refreshToken,
      user,
      isAuthenticated: Boolean(accessToken),
      login,
      register,
      refreshSession,
      fetchMe,
      logout,
      logoutAll,
      clearSession,
    }),
    [accessToken, refreshToken, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
