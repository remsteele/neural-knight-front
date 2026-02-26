import axios, { AxiosError, AxiosResponse } from "axios";
import {
  CreateGameRequest,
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
  UpdateMyProfileRequest,
} from "./types";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? "",
  headers: {
    "Content-Type": "application/json",
  },
});

let accessToken: string | null = null;

export function setApiAccessToken(token: string | null) {
  accessToken = token;
}

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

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

export function normalizeError(error: unknown): Error {
  if (error instanceof Error) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<unknown>;
    const message = getErrorMessage(axiosError.response?.data);
    return new Error(message);
  }

  return new Error("Unknown error");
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

  async health() {
    const response = await api.get("/health");
    return unwrap(response);
  },
};
