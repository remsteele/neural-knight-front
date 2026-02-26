import axios, { AxiosError, AxiosResponse } from "axios";
import {
  CreateChallengePayload,
  CreateGameRequest,
  CreateRematchPayload,
  FinishGameRequest,
  JoinQueueRequest,
  ListGamesParams,
  LoginRequest,
  LogoutRequest,
  MakeMoveRequest,
  PaginationParams,
  PostChatMessageRequest,
  RefreshTokenRequest,
  RegisterRequest,
  SendFriendRequestPayload,
  SyncGameParams,
  UpdateMyProfileRequest,
} from "./types";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? "",
  headers: {
    "Content-Type": "application/json",
  },
});

let accessToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;
let refreshHandler: (() => Promise<string | null>) | null = null;
let refreshInFlight: Promise<string | null> | null = null;

export function setApiAccessToken(token: string | null) {
  accessToken = token;
}

export function setApiUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export function setApiRefreshHandler(handler: (() => Promise<string | null>) | null) {
  refreshHandler = handler;
}

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (!axios.isAxiosError(error) || error.response?.status !== 401) {
      return Promise.reject(error);
    }

    const original = error.config as (typeof error.config & { _retry?: boolean }) | undefined;
    const requestUrl = String(original?.url ?? "");
    const isRefreshRequest = requestUrl.includes("/api/v1/auth/refresh");
    const hadAuthHeader =
      Boolean(original?.headers?.Authorization) || Boolean(accessToken);

    if (!hadAuthHeader) {
      return Promise.reject(error);
    }

    if (isRefreshRequest || original?._retry || !refreshHandler) {
      unauthorizedHandler?.();
      return Promise.reject(error);
    }

    try {
      if (!refreshInFlight) {
        refreshInFlight = refreshHandler().finally(() => {
          refreshInFlight = null;
        });
      }
      const nextToken = await refreshInFlight;
      if (!nextToken) {
        unauthorizedHandler?.();
        return Promise.reject(error);
      }

      if (original) {
        original._retry = true;
        original.headers = original.headers ?? {};
        original.headers.Authorization = `Bearer ${nextToken}`;
        return api.request(original);
      }
    } catch {
      unauthorizedHandler?.();
      return Promise.reject(error);
    }

    unauthorizedHandler?.();
    return Promise.reject(error);
  },
);

function cleanParams(params?: object) {
  if (!params) return undefined;
  const entries = Object.entries(params as Record<string, unknown>).filter(
    ([, value]) => {
    return value !== undefined && value !== null && value !== "";
  });
  return Object.fromEntries(entries);
}

function unwrap<T = unknown>(response: AxiosResponse<unknown>): T {
  const payload = response.data;
  if (payload && typeof payload === "object" && "data" in payload) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

function getErrorMessage(payload: unknown) {
  if (!payload || typeof payload !== "object") {
    return "Request failed";
  }

  const maybeMessage = (payload as { message?: unknown }).message;
  if (typeof maybeMessage === "string") {
    return maybeMessage;
  }

  const maybeError = (payload as { error?: { message?: string } }).error;
  if (maybeError?.message) {
    return maybeError.message;
  }

  return "Request failed";
}

function getErrorCode(payload: unknown) {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const nestedCode = (payload as { error?: { code?: unknown } }).error?.code;
  if (typeof nestedCode === "string" && nestedCode.trim().length > 0) {
    return nestedCode.trim().toLowerCase();
  }

  const directCode = (payload as { code?: unknown }).code;
  if (typeof directCode === "string" && directCode.trim().length > 0) {
    return directCode.trim().toLowerCase();
  }

  return null;
}

export function normalizeError(error: unknown): Error {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<unknown>;
    const message = getErrorMessage(axiosError.response?.data);
    return new Error(message);
  }

  if (error instanceof Error) {
    return error;
  }

  return new Error("Unknown error");
}

export function getApiErrorCode(error: unknown): string | null {
  if (!axios.isAxiosError(error)) {
    return null;
  }

  const payload = (error as AxiosError<unknown>).response?.data;
  return getErrorCode(payload);
}

export function getApiErrorStatus(error: unknown): number | null {
  if (!axios.isAxiosError(error)) {
    return null;
  }
  const status = (error as AxiosError<unknown>).response?.status;
  return typeof status === "number" ? status : null;
}

export const apiClient = {
  async login(payload: LoginRequest) {
    const response = await api.post("/api/v1/auth/login", payload);
    return unwrap(response);
  },

  async register(payload: RegisterRequest) {
    const response = await api.post("/api/v1/auth/register", payload);
    return unwrap(response);
  },

  async logout(payload: LogoutRequest) {
    const response = await api.post("/api/v1/auth/logout", payload);
    return unwrap(response);
  },

  async logoutAll() {
    const response = await api.post("/api/v1/auth/logout-all");
    return unwrap(response);
  },

  async me() {
    const response = await api.get("/api/v1/auth/me");
    return unwrap(response);
  },

  async refresh(payload: RefreshTokenRequest) {
    const response = await api.post("/api/v1/auth/refresh", payload);
    return unwrap(response);
  },

  async listGames(params?: ListGamesParams) {
    const response = await api.get("/api/v1/games", {
      params: cleanParams(params),
    });
    return unwrap(response);
  },

  async createGame(payload: CreateGameRequest) {
    const response = await api.post("/api/v1/games", payload);
    return unwrap(response);
  },

  async getGame(id: string) {
    const response = await api.get(`/api/v1/games/${encodeURIComponent(id)}`);
    return unwrap(response);
  },

  async abortGame(id: string) {
    const response = await api.post(
      `/api/v1/games/${encodeURIComponent(id)}/abort`,
    );
    return unwrap(response);
  },

  async finishGame(id: string, payload: FinishGameRequest) {
    const response = await api.post(
      `/api/v1/games/${encodeURIComponent(id)}/finish`,
      payload,
    );
    return unwrap(response);
  },

  async listMoves(id: string) {
    const response = await api.get(`/api/v1/games/${encodeURIComponent(id)}/moves`);
    return unwrap(response);
  },

  async makeMove(id: string, payload: MakeMoveRequest) {
    const response = await api.post(
      `/api/v1/games/${encodeURIComponent(id)}/moves`,
      payload,
    );
    return unwrap(response);
  },

  async resignGame(id: string) {
    const response = await api.post(`/api/v1/games/${encodeURIComponent(id)}/resign`);
    return unwrap(response);
  },

  async getGameState(id: string) {
    const response = await api.get(`/api/v1/games/${encodeURIComponent(id)}/state`);
    return unwrap(response);
  },

  async syncGame(id: string, params?: SyncGameParams) {
    const response = await api.get(`/api/v1/games/${encodeURIComponent(id)}/sync`, {
      params: cleanParams(params),
    });
    return unwrap(response);
  },

  async listChat(id: string, params?: PaginationParams) {
    const response = await api.get(`/api/v1/games/${encodeURIComponent(id)}/chat`, {
      params: cleanParams(params),
    });
    return unwrap(response);
  },

  async sendChat(id: string, payload: PostChatMessageRequest) {
    const response = await api.post(
      `/api/v1/games/${encodeURIComponent(id)}/chat`,
      payload,
    );
    return unwrap(response);
  },

  async queueJoin(payload: JoinQueueRequest) {
    const response = await api.post("/api/v1/queue/join", payload);
    return unwrap(response);
  },

  async queueLeave() {
    const response = await api.post("/api/v1/queue/leave");
    return unwrap(response);
  },

  async queueStatus() {
    const response = await api.get("/api/v1/queue/status");
    return unwrap(response);
  },

  async leaderboard(params?: PaginationParams) {
    const response = await api.get("/api/v1/users/leaderboard", {
      params: cleanParams(params),
    });
    return unwrap(response);
  },

  async updateProfile(payload: UpdateMyProfileRequest) {
    const response = await api.patch("/api/v1/users/me/profile", payload);
    return unwrap(response);
  },

  async getUser(id: string) {
    const response = await api.get(`/api/v1/users/${encodeURIComponent(id)}`);
    return unwrap(response);
  },

  async friendsOverview(params?: PaginationParams) {
    const response = await api.get("/api/v1/friends/overview", {
      params: cleanParams(params),
    });
    return unwrap(response);
  },

  async listFriends() {
    const response = await api.get("/api/v1/friends");
    return unwrap(response);
  },

  async listFriendRequests(params?: PaginationParams) {
    const response = await api.get("/api/v1/friends/requests", {
      params: cleanParams(params),
    });
    return unwrap(response);
  },

  async sendFriendRequest(payload: SendFriendRequestPayload) {
    const response = await api.post("/api/v1/friends/requests", payload);
    return unwrap(response);
  },

  async acceptFriendRequest(id: string) {
    const response = await api.post(`/api/v1/friends/requests/${encodeURIComponent(id)}/accept`);
    return unwrap(response);
  },

  async declineFriendRequest(id: string) {
    const response = await api.post(`/api/v1/friends/requests/${encodeURIComponent(id)}/decline`);
    return unwrap(response);
  },

  async removeFriend(id: string) {
    const response = await api.delete(`/api/v1/friends/${encodeURIComponent(id)}`);
    return unwrap(response);
  },

  async listChallenges(params?: PaginationParams) {
    const response = await api.get("/api/v1/challenges", {
      params: cleanParams(params),
    });
    return unwrap(response);
  },

  async createChallenge(payload: CreateChallengePayload) {
    const response = await api.post("/api/v1/challenges", payload);
    return unwrap(response);
  },

  async acceptChallenge(id: string) {
    const response = await api.post(`/api/v1/challenges/${encodeURIComponent(id)}/accept`);
    return unwrap(response);
  },

  async declineChallenge(id: string) {
    const response = await api.post(`/api/v1/challenges/${encodeURIComponent(id)}/decline`);
    return unwrap(response);
  },

  async cancelChallenge(id: string) {
    const response = await api.post(`/api/v1/challenges/${encodeURIComponent(id)}/cancel`);
    return unwrap(response);
  },

  async requestRematch(id: string, payload?: CreateRematchPayload) {
    const response = await api.post(
      `/api/v1/games/${encodeURIComponent(id)}/rematch`,
      payload ?? {},
    );
    return unwrap(response);
  },

  async listNotifications(params?: PaginationParams) {
    const response = await api.get("/api/v1/notifications", {
      params: cleanParams(params),
    });
    return unwrap(response);
  },

  async markNotificationRead(id: string) {
    const response = await api.post(`/api/v1/notifications/${encodeURIComponent(id)}/read`);
    return unwrap(response);
  },

  async markAllNotificationsRead() {
    const response = await api.post("/api/v1/notifications/read-all");
    return unwrap(response);
  },

  async health() {
    const response = await api.get("/health");
    return unwrap(response);
  },
};
