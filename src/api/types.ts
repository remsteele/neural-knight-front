export interface APIError {
  code?: string;
  message: string;
}

export interface ErrorResponse {
  error: APIError;
}

export interface SuccessResponse<T = unknown> {
  data: T;
}

export interface LoginRequest {
  identifier: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

export interface LogoutRequest {
  refresh_token: string;
}

export interface RefreshTokenRequest {
  refresh_token: string;
}

export interface CreateGameRequest {
  opponent_id: string;
  time_control: string;
  initial_fen?: string;
  opening_name?: string;
  is_rated?: boolean;
}

export interface MakeMoveRequest {
  move: string;
}

export interface SyncGameParams {
  since_ply?: number;
  wait_ms?: number;
}

export interface FinishGameRequest {
  result: string;
  final_fen?: string;
  pgn?: string;
}

export interface PostChatMessageRequest {
  message: string;
}

export interface JoinQueueRequest {
  rating_preference: string;
  time_control: string;
}

export interface SendFriendRequestPayload {
  username: string;
}

export interface CreateChallengePayload {
  opponent_id: string;
  time_control?: string;
  opening_name?: string;
  initial_fen?: string;
  is_rated?: boolean;
  source_game_id?: string;
}

export interface CreateRematchPayload {
  time_control?: string;
  is_rated?: boolean;
}

export interface UpdateMyProfileRequest {
  display_name?: string;
  bio?: string;
  country_code?: string;
  avatar_url?: string;
}

export interface ListGamesParams {
  status?: string;
  result?: string;
  limit?: number;
  offset?: number;
}

export interface PaginationParams {
  limit?: number;
  offset?: number;
}
