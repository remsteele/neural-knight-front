import { MoveSnapshot, SideColor, normalizeGame, normalizeMove } from "./normalize";

type AnyRecord = Record<string, unknown>;

export interface LiveStateSnapshot {
  game: ReturnType<typeof normalizeGame>;
  myColor: SideColor | null;
  turn: "w" | "b" | null;
  isMyTurn: boolean;
  moveCount: number;
  whiteTimeLeftMs: number | null;
  blackTimeLeftMs: number | null;
  serverNow: string | null;
  timeoutBy: string | null;
  lastMove: MoveSnapshot | null;
}

export interface GameSyncSnapshot {
  hasUpdates: boolean;
  latestPly: number;
  sincePly: number;
  moves: MoveSnapshot[];
  state: LiveStateSnapshot | null;
}

function asRecord(value: unknown): AnyRecord | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as AnyRecord;
}

function asString(value: unknown): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function asBoolean(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const text = value.toLowerCase();
    if (text === "true") return true;
    if (text === "false") return false;
  }
  return null;
}

function parseTurn(value: unknown): "w" | "b" | null {
  const text = asString(value)?.toLowerCase();
  if (!text) return null;
  if (text === "w" || text === "white") return "w";
  if (text === "b" || text === "black") return "b";
  return null;
}

function parseSide(value: unknown): SideColor | null {
  const text = asString(value)?.toLowerCase();
  if (!text) return null;
  if (text === "w" || text === "white") return "white";
  if (text === "b" || text === "black") return "black";
  return null;
}

export function parseLiveState(payload: unknown): LiveStateSnapshot | null {
  const record = asRecord(payload);
  if (!record) return null;

  const gameRecord = asRecord(record.game ?? record.match);
  const lastMoveRecord = asRecord(record.last_move);
  const turn = parseTurn(record.turn ?? gameRecord?.turn);
  const fen =
    asString(lastMoveRecord?.fen_after) ??
    asString(gameRecord?.current_fen) ??
    asString(gameRecord?.final_fen) ??
    asString(gameRecord?.initial_fen);

  const game = normalizeGame(
    gameRecord
      ? {
          ...gameRecord,
          current_fen: fen ?? gameRecord.current_fen,
          turn: turn ?? gameRecord.turn,
        }
      : null,
  );

  const myColor = parseSide(record.my_color);
  const isMyTurn =
    asBoolean(record.is_my_turn) ??
    Boolean(myColor && turn && ((myColor === "white" && turn === "w") || (myColor === "black" && turn === "b")));
  const lastMove = lastMoveRecord ? normalizeMove(lastMoveRecord, 0) : null;

  return {
    game,
    myColor,
    turn,
    isMyTurn,
    moveCount: asNumber(record.move_count) ?? 0,
    whiteTimeLeftMs: asNumber(record.white_time_left_ms) ?? asNumber(gameRecord?.white_time_left_ms),
    blackTimeLeftMs: asNumber(record.black_time_left_ms) ?? asNumber(gameRecord?.black_time_left_ms),
    serverNow: asString(record.server_now),
    timeoutBy: asString(record.timeout_by),
    lastMove,
  };
}

export function parseGameSync(payload: unknown): GameSyncSnapshot {
  const record = asRecord(payload) ?? {};
  const movesRaw = Array.isArray(record.moves) ? record.moves : [];
  const moves = movesRaw.map((entry, index) => normalizeMove(entry, index));
  const latestPly =
    asNumber(record.latest_ply) ??
    moves.reduce((max, move) => Math.max(max, move.ply), 0);
  const sincePly = asNumber(record.since_ply) ?? 0;

  return {
    hasUpdates: asBoolean(record.has_updates) ?? moves.length > 0,
    latestPly,
    sincePly,
    moves,
    state: parseLiveState(record.state),
  };
}

export function mergeMoves(existing: MoveSnapshot[], incoming: MoveSnapshot[]) {
  if (incoming.length === 0) return existing;
  const byPly = new Map<number, MoveSnapshot>();
  for (const move of existing) {
    byPly.set(move.ply, move);
  }
  for (const move of incoming) {
    byPly.set(move.ply, move);
  }
  return Array.from(byPly.values()).sort((a, b) => a.ply - b.ply);
}
