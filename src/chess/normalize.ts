import { BoardSquare, fenActiveColor, parseSquare, parseUciMove, PieceColor, START_FEN } from "./board";

type AnyRecord = Record<string, unknown>;

export type SideColor = "white" | "black";

export interface UserSnapshot {
  id: string | null;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  countryCode: string | null;
  bio: string | null;
  rating: number | null;
}

export interface GamePlayerSnapshot extends UserSnapshot {
  side: SideColor;
}

export interface GameSnapshot {
  id: string;
  status: string;
  result: string | null;
  timeControl: string | null;
  incrementMs: number | null;
  openingName: string | null;
  isRated: boolean;
  createdAt: string | null;
  updatedAt: string | null;
  fen: string;
  pgn: string | null;
  turn: PieceColor;
  whiteTimeLeftMs: number | null;
  blackTimeLeftMs: number | null;
  white: GamePlayerSnapshot;
  black: GamePlayerSnapshot;
}

export interface MoveSnapshot {
  id: string;
  ply: number;
  notation: string;
  san: string | null;
  uci: string | null;
  from: BoardSquare | null;
  to: BoardSquare | null;
  promotion: string | null;
  fen: string | null;
  playerId: string | null;
  color: SideColor | null;
  createdAt: string | null;
}

export interface QueueSnapshot {
  inQueue: boolean;
  matchedGameId: string | null;
  status: string | null;
  ratingPreference: string | null;
  timeControl: string | null;
  joinedAt: string | null;
  label: string;
}

export interface LeaderboardEntry extends UserSnapshot {
  rank: number;
  gamesPlayed: number | null;
  wins: number | null;
  losses: number | null;
  draws: number | null;
}

export interface ChatMessageSnapshot {
  id: string;
  message: string;
  senderId: string | null;
  senderName: string;
  senderAvatarUrl: string | null;
  createdAt: string | null;
  mine: boolean;
}

export interface SocialUserSnapshot {
  userId: string | null;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  rating: number | null;
  isOnline: boolean;
  lastSeenAt: string | null;
}

export interface FriendSnapshot {
  friendshipId: string | null;
  friend: SocialUserSnapshot;
  connectedAt: string | null;
}

export interface FriendRequestSnapshot {
  id: string | null;
  status: string | null;
  requester: SocialUserSnapshot;
  receiver: SocialUserSnapshot;
  createdAt: string | null;
  respondedAt: string | null;
}

export interface ChallengeSnapshot {
  id: string | null;
  status: string | null;
  timeControl: string | null;
  isRated: boolean;
  sourceGameId: string | null;
  challenger: SocialUserSnapshot;
  challengee: SocialUserSnapshot;
  createdAt: string | null;
  expiresAt: string | null;
}

export interface NotificationSnapshot {
  id: string | null;
  kind: string | null;
  title: string;
  message: string;
  actor: SocialUserSnapshot | null;
  friendRequestId: string | null;
  challengeId: string | null;
  gameId: string | null;
  isRead: boolean;
  createdAt: string | null;
}

export interface SocialOverviewSnapshot {
  friends: FriendSnapshot[];
  incomingRequests: FriendRequestSnapshot[];
  outgoingRequests: FriendRequestSnapshot[];
  incomingChallenges: ChallengeSnapshot[];
  outgoingChallenges: ChallengeSnapshot[];
  unreadNotifications: number;
}

export interface NotificationsSnapshot {
  items: NotificationSnapshot[];
  unreadCount: number;
}

export interface ChallengeListSnapshot {
  incoming: ChallengeSnapshot[];
  outgoing: ChallengeSnapshot[];
}

const COMMON_ARRAY_KEYS = [
  "items",
  "results",
  "rows",
  "list",
  "records",
] as const;

function asRecord(value: unknown): AnyRecord | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as AnyRecord;
}

function hasAnyOwnKey(value: unknown, keys: readonly string[]): boolean {
  const record = asRecord(value);
  if (!record) return false;

  return keys.some((key) => {
    return Object.prototype.hasOwnProperty.call(record, key) && record[key] !== undefined && record[key] !== null;
  });
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asString(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asUUID(value: unknown): string | null {
  const parsed = asString(value);
  if (!parsed) return null;
  const lowered = parsed.toLowerCase();
  if (lowered === "00000000-0000-0000-0000-000000000000") {
    return null;
  }
  return parsed;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

function asBoolean(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const lowered = value.trim().toLowerCase();
    if (lowered === "true") return true;
    if (lowered === "false") return false;
  }
  return null;
}

function deepFind(
  value: unknown,
  keys: readonly string[],
  depth = 0,
  seen = new WeakSet<object>(),
): unknown {
  if (depth > 8 || !value || typeof value !== "object") {
    return undefined;
  }
  if (seen.has(value)) {
    return undefined;
  }
  seen.add(value);

  const record = value as AnyRecord;
  for (const key of keys) {
    if (key in record && record[key] !== undefined && record[key] !== null) {
      return record[key];
    }
  }

  for (const nested of Object.values(record)) {
    const found = deepFind(nested, keys, depth + 1, seen);
    if (found !== undefined) {
      return found;
    }
  }

  return undefined;
}

function unwrapPayload(payload: unknown): unknown {
  const record = asRecord(payload);
  if (!record) return payload;
  return "data" in record ? record.data : payload;
}

function findArray(payload: unknown, preferredKeys: readonly string[]): unknown[] {
  const unwrapped = unwrapPayload(payload);
  if (Array.isArray(unwrapped)) return unwrapped;

  const combinedKeys = [...preferredKeys, ...COMMON_ARRAY_KEYS];
  for (const key of combinedKeys) {
    const candidate = deepFind(unwrapped, [key]);
    if (Array.isArray(candidate)) {
      return candidate;
    }
  }

  const record = asRecord(unwrapped);
  if (!record) return [];

  for (const value of Object.values(record)) {
    if (Array.isArray(value) && value.length > 0) {
      return value;
    }
  }

  return [];
}

function parseSide(value: unknown): SideColor | null {
  const text = asString(value)?.toLowerCase();
  if (!text) return null;
  if (text === "white" || text === "w") return "white";
  if (text === "black" || text === "b") return "black";
  return null;
}

function parseTurn(value: unknown): PieceColor | null {
  const text = asString(value)?.toLowerCase();
  if (!text) return null;
  if (text === "white" || text === "w") return "w";
  if (text === "black" || text === "b") return "b";
  return null;
}

function pickRating(value: unknown): number | null {
  const direct = asNumber(deepFind(value, [
    "rating",
    "elo",
    "current_rating",
    "rapid_rating",
    "blitz_rating",
    "classical_rating",
  ]));
  if (direct !== null) return direct;

  const ratingsRecord = asRecord(deepFind(value, ["ratings", "rating"]));
  if (!ratingsRecord) return null;
  for (const ratingValue of Object.values(ratingsRecord)) {
    const numeric = asNumber(ratingValue);
    if (numeric !== null) return numeric;
  }
  return null;
}

function normalizeUser(source: unknown): UserSnapshot {
  return {
    id: asString(deepFind(source, ["id", "user_id", "userId", "account_id", "uuid"])),
    username: asString(deepFind(source, ["username", "user_name", "userName", "handle", "login"])),
    displayName: asString(deepFind(source, ["display_name", "displayName", "full_name", "fullName", "name"])),
    avatarUrl: asString(
      deepFind(source, [
        "avatar_url",
        "avatarUrl",
        "avatar",
        "profile_picture",
        "profilePicture",
        "profile_image",
        "profileImage",
        "image_url",
        "imageUrl",
        "photo_url",
        "photoUrl",
        "photo",
        "picture",
      ]),
    ),
    countryCode: asString(deepFind(source, ["country_code", "countryCode", "country"])),
    bio: asString(deepFind(source, ["bio", "about"])),
    rating: pickRating(source),
  };
}

function normalizeGamePlayer(game: unknown, side: SideColor): GamePlayerSnapshot {
  const sideObject = asRecord(deepFind(game, [
    `${side}_player`,
    `${side}Player`,
    `${side}_user`,
    `${side}User`,
    `${side}_profile`,
    `player_${side}`,
  ]));

  const players = asArray(deepFind(game, ["players", "participants", "sides"]));
  const fromCollection = players.find((entry) => {
    return parseSide(deepFind(entry, ["side", "color"])) === side;
  });

  const merged = sideObject ?? fromCollection ?? {};
  const baseUser = normalizeUser(merged);

  const fallbackId = asString(
    deepFind(game, [
      `${side}_user_id`,
      `${side}UserId`,
      `${side}_player_id`,
      `${side}PlayerId`,
      `${side}_id`,
      `${side}Id`,
    ]),
  );
  const fallbackRating = asNumber(
    deepFind(game, [
      `${side}_rating`,
      `${side}Rating`,
      `${side}_elo_before`,
      `${side}EloBefore`,
      `${side}_elo_after`,
      `${side}EloAfter`,
      `${side}_elo`,
      `${side}Elo`,
    ]),
  );

  return {
    ...baseUser,
    id: baseUser.id ?? fallbackId,
    rating: baseUser.rating ?? fallbackRating,
    side,
  };
}

function normalizeStatus(value: unknown) {
  const status = asString(value)?.toLowerCase();
  if (!status) return "active";
  if (status.includes("abort")) return "aborted";
  if (status.includes("finish") || status.includes("complete")) return "finished";
  if (status.includes("active") || status.includes("playing") || status.includes("in_progress")) {
    return "active";
  }
  return status;
}

function normalizeResult(value: unknown): string | null {
  const result = asString(value)?.toLowerCase();
  if (!result) return null;
  if (result === "white_win" || result === "black_win" || result === "draw") {
    return result;
  }
  if (result.includes("white")) return "white_win";
  if (result.includes("black")) return "black_win";
  if (result.includes("draw") || result.includes("stalemate")) return "draw";
  return result;
}

export function normalizeGame(source: unknown): GameSnapshot | null {
  if (Array.isArray(source)) return null;

  const id = asString(
    deepFind(source, ["id", "game_id", "gameId", "match_id", "matchId", "uuid"]),
  );
  if (!id) return null;

  const fen =
    asString(
      deepFind(source, [
        "current_fen",
        "fen",
        "board_fen",
        "latest_fen",
        "position_fen",
        "final_fen",
        "initial_fen",
      ]),
    ) ?? START_FEN;

  const turn =
    parseTurn(
      deepFind(source, ["turn", "active_color", "side_to_move", "to_move", "current_turn"]),
    ) ?? fenActiveColor(fen);

  return {
    id,
    status: normalizeStatus(deepFind(source, ["status", "state"])),
    result: normalizeResult(deepFind(source, ["result", "outcome"])),
    timeControl: asString(deepFind(source, ["time_control", "timeControl", "clock"])),
    incrementMs: asNumber(deepFind(source, ["increment_ms", "incrementMs"])),
    openingName: asString(deepFind(source, ["opening_name", "opening", "eco_name"])),
    isRated: asBoolean(deepFind(source, ["is_rated", "rated"])) ?? true,
    createdAt: asString(deepFind(source, ["created_at", "createdAt", "started_at", "start_time"])),
    updatedAt: asString(deepFind(source, ["updated_at", "updatedAt", "finished_at", "ended_at"])),
    fen,
    pgn: asString(deepFind(source, ["pgn"])),
    turn,
    whiteTimeLeftMs: asNumber(deepFind(source, ["white_time_left_ms", "whiteTimeLeftMs"])),
    blackTimeLeftMs: asNumber(deepFind(source, ["black_time_left_ms", "blackTimeLeftMs"])),
    white: normalizeGamePlayer(source, "white"),
    black: normalizeGamePlayer(source, "black"),
  };
}

export function extractGames(payload: unknown): GameSnapshot[] {
  const unwrapped = unwrapPayload(payload);
  const list = findArray(unwrapped, ["games", "matches", "history"]);
  const parsed = list
    .map((entry) => normalizeGame(entry))
    .filter((entry): entry is GameSnapshot => entry !== null);

  if (parsed.length > 0) {
    return parsed;
  }

  const topLevel = hasAnyOwnKey(unwrapped, ["id", "game_id", "gameId", "match_id", "matchId", "uuid"])
    ? normalizeGame(unwrapped)
    : null;
  if (topLevel) return [topLevel];

  const container = asRecord(unwrapped);
  const nestedGame = normalizeGame(container?.game ?? container?.match ?? container?.matched_game);
  if (nestedGame) return [nestedGame];

  return [];
}

export function extractGame(payload: unknown): GameSnapshot | null {
  const games = extractGames(payload);
  return games[0] ?? null;
}

export function normalizeMove(source: unknown, index: number): MoveSnapshot {
  const directUci = asString(
    deepFind(source, ["uci", "move_uci", "lan", "coordinate", "coordinate_move"]),
  );
  const genericMove = asString(deepFind(source, ["move", "notation", "algebraic"]));
  const parsedFromGeneric = parseUciMove(genericMove);
  const parsedFromDirect = parseUciMove(directUci);
  const parsed = parsedFromDirect ?? parsedFromGeneric;

  const sanCandidate = asString(deepFind(source, ["san", "algebraic", "move_san"]));
  const uci = directUci ?? (parsed ? `${parsed.from}${parsed.to}${parsed.promotion ?? ""}` : null);
  const from = parseSquare(deepFind(source, ["from", "source", "origin"])) ?? parsed?.from ?? null;
  const to = parseSquare(deepFind(source, ["to", "target", "destination"])) ?? parsed?.to ?? null;

  return {
    id:
      asString(deepFind(source, ["id", "move_id", "moveId", "uuid"])) ??
      `${index + 1}-${sanCandidate ?? genericMove ?? uci ?? "move"}`,
    ply: asNumber(deepFind(source, ["ply", "move_number", "moveNumber", "index"])) ?? index + 1,
    notation: sanCandidate ?? genericMove ?? uci ?? `Move ${index + 1}`,
    san: sanCandidate,
    uci,
    from,
    to,
    promotion: asString(deepFind(source, ["promotion"])) ?? parsed?.promotion ?? null,
    fen: asString(deepFind(source, ["fen", "board_fen", "after_fen", "current_fen"])),
    playerId: asString(
      deepFind(source, [
        "player_id",
        "playerId",
        "player_user_id",
        "playerUserId",
        "user_id",
        "userId",
      ]),
    ),
    color: parseSide(deepFind(source, ["color", "side", "player_color"])),
    createdAt: asString(deepFind(source, ["created_at", "createdAt", "timestamp"])),
  };
}

export function extractMoves(payload: unknown): MoveSnapshot[] {
  const entries = findArray(payload, ["moves", "history", "game_moves"]);
  if (entries.length === 0) {
    const lone = asRecord(unwrapPayload(payload));
    if (lone) {
      const notation = asString(deepFind(lone, ["move", "san", "uci", "notation"]));
      if (notation) {
        return [normalizeMove(lone, 0)];
      }
    }
  }

  return entries.map((entry, index) => normalizeMove(entry, index));
}

export function extractLastMove(moves: MoveSnapshot[]) {
  if (moves.length === 0) return null;
  const last = moves[moves.length - 1];
  if (!last.from || !last.to) return null;
  return {
    from: last.from,
    to: last.to,
  };
}

export function extractQueueSnapshot(payload: unknown): QueueSnapshot {
  const unwrapped = unwrapPayload(payload);

  const gameRecord = asRecord(deepFind(unwrapped, ["game", "match", "matched_game"]));
  const matchedGameId =
    asString(deepFind(unwrapped, ["matched_game_id", "matchedGameId", "game_id", "gameId", "match_id"])) ??
    asString(deepFind(gameRecord, ["id", "game_id", "gameId"])) ??
    null;

  const status = asString(deepFind(unwrapped, ["status", "state", "queue_status"]))?.toLowerCase() ?? null;
  const inQueue =
    asBoolean(deepFind(unwrapped, ["in_queue", "inQueue", "queued", "is_queued", "searching"])) ??
    Boolean(status && (status.includes("queue") || status.includes("search")));

  const trulyQueued = matchedGameId ? false : inQueue;

  return {
    inQueue: trulyQueued,
    matchedGameId,
    status,
    ratingPreference: asString(
      deepFind(unwrapped, ["rating_preference", "ratingPreference", "preference"]),
    ),
    timeControl: asString(deepFind(unwrapped, ["time_control", "timeControl"])),
    joinedAt: asString(deepFind(unwrapped, ["joined_at", "joinedAt", "queued_at", "queuedAt"])),
    label: matchedGameId
      ? "Match found"
      : trulyQueued
        ? "Searching for opponent"
        : "Not in queue",
  };
}

export function extractLeaderboard(payload: unknown): LeaderboardEntry[] {
  const entries = findArray(payload, ["leaderboard", "players", "users"]);
  return entries.map((entry, index) => {
    const user = normalizeUser(entry);
    return {
      ...user,
      rank: asNumber(deepFind(entry, ["rank", "position"])) ?? index + 1,
      gamesPlayed: asNumber(deepFind(entry, ["games_played", "gamesPlayed"])),
      wins: asNumber(deepFind(entry, ["wins"])),
      losses: asNumber(deepFind(entry, ["losses"])),
      draws: asNumber(deepFind(entry, ["draws"])),
    };
  });
}

export function extractProfile(payload: unknown): UserSnapshot {
  return normalizeUser(unwrapPayload(payload));
}

export function extractChatMessages(payload: unknown, myUserId: string | null): ChatMessageSnapshot[] {
  const entries = findArray(payload, ["messages", "chat", "comments"]);

  const parsed = entries
    .map((entry, index) => {
      const message = asString(deepFind(entry, ["message", "text", "body", "content"]));
      if (!message) return null;

      const senderRecord = asRecord(deepFind(entry, ["sender", "author", "user", "player"]));
      const senderId =
        asString(deepFind(senderRecord, ["id", "user_id", "userId"])) ??
        asString(deepFind(entry, ["sender_id", "senderId", "user_id", "userId"]));
      const sender = normalizeUser(senderRecord ?? entry);
      const senderName =
        sender.displayName ?? sender.username ?? (senderId ? `Player ${senderId.slice(0, 6)}` : "Player");

      return {
        id:
          asString(deepFind(entry, ["id", "message_id", "messageId", "uuid"])) ??
          `${index + 1}-${senderId ?? "sender"}`,
        message,
        senderId,
        senderName,
        senderAvatarUrl: sender.avatarUrl,
        createdAt: asString(deepFind(entry, ["created_at", "createdAt", "timestamp"])),
        mine: Boolean(myUserId && senderId && myUserId === senderId),
      };
    })
    .filter((entry): entry is ChatMessageSnapshot => entry !== null);

  const seen = new Set<string>();
  const deduped: Array<ChatMessageSnapshot & { _i: number }> = [];
  for (let index = 0; index < parsed.length; index += 1) {
    const entry = parsed[index];
    if (seen.has(entry.id)) continue;
    seen.add(entry.id);
    deduped.push({ ...entry, _i: index });
  }

  deduped.sort((a, b) => {
    const aTime = a.createdAt ? Date.parse(a.createdAt) : Number.NaN;
    const bTime = b.createdAt ? Date.parse(b.createdAt) : Number.NaN;
    const aValid = Number.isFinite(aTime);
    const bValid = Number.isFinite(bTime);

    if (aValid && bValid && aTime !== bTime) {
      return aTime - bTime;
    }
    if (aValid !== bValid) {
      return aValid ? -1 : 1;
    }
    return a._i - b._i;
  });

  return deduped.map(({ _i, ...entry }) => entry);
}

function normalizeSocialUser(source: unknown): SocialUserSnapshot {
  const id = asUUID(deepFind(source, ["user_id", "userId", "id"]));
  return {
    userId: id,
    username: asString(deepFind(source, ["username"])),
    displayName: asString(deepFind(source, ["display_name", "displayName", "name"])),
    avatarUrl: asString(deepFind(source, ["avatar_url", "avatarUrl", "avatar"])),
    rating: asNumber(deepFind(source, ["rating"])),
    isOnline: asBoolean(deepFind(source, ["is_online", "isOnline"])) ?? false,
    lastSeenAt: asString(deepFind(source, ["last_seen_at", "lastSeenAt"])),
  };
}

function normalizeFriend(source: unknown): FriendSnapshot {
  return {
    friendshipId: asUUID(deepFind(source, ["friendship_id", "friendshipId", "id"])),
    friend: normalizeSocialUser(deepFind(source, ["friend", "user"]) ?? source),
    connectedAt: asString(deepFind(source, ["connected_at", "connectedAt", "created_at", "createdAt"])),
  };
}

function normalizeFriendRequest(source: unknown): FriendRequestSnapshot {
  return {
    id: asUUID(deepFind(source, ["id", "request_id", "requestId"])),
    status: asString(deepFind(source, ["status"])),
    requester: normalizeSocialUser(deepFind(source, ["requester"]) ?? source),
    receiver: normalizeSocialUser(deepFind(source, ["receiver"]) ?? source),
    createdAt: asString(deepFind(source, ["created_at", "createdAt"])),
    respondedAt: asString(deepFind(source, ["responded_at", "respondedAt"])),
  };
}

function normalizeChallenge(source: unknown): ChallengeSnapshot {
  return {
    id: asUUID(deepFind(source, ["id", "challenge_id", "challengeId"])),
    status: asString(deepFind(source, ["status"])),
    timeControl: asString(deepFind(source, ["time_control", "timeControl"])),
    isRated: asBoolean(deepFind(source, ["is_rated", "isRated"])) ?? true,
    sourceGameId: asUUID(deepFind(source, ["source_game_id", "sourceGameId"])),
    challenger: normalizeSocialUser(deepFind(source, ["challenger"]) ?? source),
    challengee: normalizeSocialUser(deepFind(source, ["challengee"]) ?? source),
    createdAt: asString(deepFind(source, ["created_at", "createdAt"])),
    expiresAt: asString(deepFind(source, ["expires_at", "expiresAt"])),
  };
}

function normalizeNotification(source: unknown): NotificationSnapshot {
  const title = asString(deepFind(source, ["title"])) ?? "Notification";
  const message = asString(deepFind(source, ["message"])) ?? "";

  return {
    id: asUUID(deepFind(source, ["id", "notification_id", "notificationId"])),
    kind: asString(deepFind(source, ["kind", "type"])),
    title,
    message,
    actor: asRecord(deepFind(source, ["actor"])) ? normalizeSocialUser(deepFind(source, ["actor"])) : null,
    friendRequestId: asUUID(deepFind(source, ["friend_request_id", "friendRequestId"])),
    challengeId: asUUID(deepFind(source, ["challenge_id", "challengeId"])),
    gameId: asUUID(deepFind(source, ["game_id", "gameId"])),
    isRead: asBoolean(deepFind(source, ["is_read", "isRead"])) ?? false,
    createdAt: asString(deepFind(source, ["created_at", "createdAt"])),
  };
}

export function extractSocialOverview(payload: unknown): SocialOverviewSnapshot {
  const unwrapped = unwrapPayload(payload);
  const container = asRecord(unwrapped) ?? {};

  const friends = asArray(deepFind(container, ["friends"])).map((entry) => normalizeFriend(entry));
  const incomingRequests = asArray(deepFind(container, ["incoming_requests", "incomingRequests"])).map((entry) => normalizeFriendRequest(entry));
  const outgoingRequests = asArray(deepFind(container, ["outgoing_requests", "outgoingRequests"])).map((entry) => normalizeFriendRequest(entry));
  const incomingChallenges = asArray(deepFind(container, ["incoming_challenges", "incomingChallenges"])).map((entry) => normalizeChallenge(entry));
  const outgoingChallenges = asArray(deepFind(container, ["outgoing_challenges", "outgoingChallenges"])).map((entry) => normalizeChallenge(entry));

  return {
    friends,
    incomingRequests,
    outgoingRequests,
    incomingChallenges,
    outgoingChallenges,
    unreadNotifications: asNumber(deepFind(container, ["unread_notifications", "unreadNotifications"])) ?? 0,
  };
}

export function extractNotifications(payload: unknown): NotificationsSnapshot {
  const unwrapped = unwrapPayload(payload);
  const items = findArray(unwrapped, ["items", "notifications"]).map((entry) => normalizeNotification(entry));
  const unreadCount = asNumber(deepFind(unwrapped, ["unread_count", "unreadCount"])) ?? 0;

  return {
    items,
    unreadCount,
  };
}

export function extractChallengeList(payload: unknown): ChallengeListSnapshot {
  const unwrapped = unwrapPayload(payload);
  const container = asRecord(unwrapped) ?? {};

  const incoming = asArray(deepFind(container, ["incoming", "incoming_challenges", "incomingChallenges"]))
    .map((entry) => normalizeChallenge(entry));
  const outgoing = asArray(deepFind(container, ["outgoing", "outgoing_challenges", "outgoingChallenges"]))
    .map((entry) => normalizeChallenge(entry));

  return {
    incoming,
    outgoing,
  };
}

export function getUserLabel(user: Pick<UserSnapshot, "displayName" | "username" | "id">) {
  return user.displayName ?? user.username ?? (user.id ? `Player ${user.id.slice(0, 6)}` : "Player");
}

export function getOpponent(game: GameSnapshot, myId: string | null) {
  if (!myId) return game.black;
  if (game.white.id === myId) return game.black;
  if (game.black.id === myId) return game.white;
  return game.black;
}

export function getPlayerSide(game: GameSnapshot, myId: string | null): SideColor | null {
  if (!myId) return null;
  if (game.white.id === myId) return "white";
  if (game.black.id === myId) return "black";
  return null;
}

export function formatTimeControl(timeControl: string | null) {
  const normalized = normalizeTimeControlForRequest(timeControl);
  if (!normalized) return "Unknown";

  const canonicalMatch = normalized.match(/^([a-z]+)_(\d{1,3})_(\d{1,3})$/);
  if (canonicalMatch) {
    const [, variant, base, increment] = canonicalMatch;
    const variantLabel = variant.slice(0, 1).toUpperCase() + variant.slice(1);
    return `${variantLabel} ${base}+${increment}`;
  }

  const plusMatch = normalized.match(/^(\d{1,3})\+(\d{1,3})$/);
  if (plusMatch) {
    const [, base, increment] = plusMatch;
    return `${base}+${increment}`;
  }

  const readable = normalized.replace("|", "+").replace(/[-_]/g, " ");
  return readable
    .replace("rapid", "Rapid")
    .replace("blitz", "Blitz")
    .replace("bullet", "Bullet")
    .replace("classical", "Classical");
}

export function normalizeTimeControlForRequest(timeControl: string | null) {
  if (!timeControl) return null;
  const trimmed = timeControl.trim().toLowerCase();
  if (!trimmed) return null;

  const canonicalMatch = trimmed.match(/^([a-z]+)_(\d{1,3})_(\d{1,3})$/);
  if (canonicalMatch) {
    return `${canonicalMatch[1]}_${canonicalMatch[2]}_${canonicalMatch[3]}`;
  }

  const legacyMatch = trimmed.match(/^([a-z]+)-(\d{1,3})\|(\d{1,3})$/);
  if (legacyMatch) {
    return `${legacyMatch[1]}_${legacyMatch[2]}_${legacyMatch[3]}`;
  }

  const plusMatch = trimmed.match(/^(\d{1,3})\+(\d{1,3})$/);
  if (plusMatch) {
    return `${plusMatch[1]}+${plusMatch[2]}`;
  }

  return trimmed;
}

export function formatGameResultForViewer(game: GameSnapshot, myId: string | null) {
  if (!game.result) return game.status === "active" ? "In progress" : "Pending";
  if (game.result === "draw") return "Draw";

  const mySide = getPlayerSide(game, myId);
  if (!mySide) {
    return game.result === "white_win" ? "White won" : "Black won";
  }

  const iWon =
    (game.result === "white_win" && mySide === "white") ||
    (game.result === "black_win" && mySide === "black");

  return iWon ? "Won" : "Lost";
}
