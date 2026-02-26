import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  apiClient,
  setApiAccessToken,
  setApiRefreshHandler,
  setApiUnauthorizedHandler,
} from "../api/client";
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

  const clearSession = useCallback(() => {
    persistTokens(null, null);
    setUser(null);
    clearTokens();
    clearUser();
  }, []);

  const applyAuthPayload = useCallback((payload: unknown) => {
    const parsed = extractAuthBundle(payload);
    const nextAccess = parsed.accessToken ?? accessToken;
    const nextRefresh = parsed.refreshToken ?? refreshToken;

    persistTokens(nextAccess, nextRefresh);

    if (parsed.user) {
      setUser(parsed.user);
      saveUser(parsed.user);
    }
  }, [accessToken, refreshToken]);

  useEffect(() => {
    setApiUnauthorizedHandler(() => {
      clearSession();
    });
    setApiRefreshHandler(async () => {
      try {
        const tokens = loadTokens();
        if (!tokens.refreshToken) {
          return null;
        }
        const response = await apiClient.refresh({ refresh_token: tokens.refreshToken });
        applyAuthPayload(response);
        const latest = loadTokens();
        return latest.accessToken;
      } catch {
        return null;
      }
    });
    return () => {
      setApiUnauthorizedHandler(null);
      setApiRefreshHandler(null);
    };
  }, [applyAuthPayload, clearSession]);

  useEffect(() => {
    const handler = (event: StorageEvent) => {
      if (event.key !== "neural_knight_tokens") return;
      if (!event.newValue) {
        clearSession();
      }
    };
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("storage", handler);
    };
  }, [clearSession]);

  useEffect(() => {
    const verifyStoredToken = () => {
      if (!accessToken) return;
      const stored = loadTokens();
      if (!stored.accessToken) {
        clearSession();
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        verifyStoredToken();
      }
    };

    const interval = window.setInterval(verifyStoredToken, 5000);
    window.addEventListener("focus", verifyStoredToken);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", verifyStoredToken);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [accessToken, clearSession]);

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
