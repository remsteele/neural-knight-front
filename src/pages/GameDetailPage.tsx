import {
  FormEvent,
  ReactNode,
  createElement,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import Grid from "@mui/material/Grid2";
import CompareArrowsRoundedIcon from "@mui/icons-material/CompareArrowsRounded";
import FlagRoundedIcon from "@mui/icons-material/FlagRounded";
import HandshakeRoundedIcon from "@mui/icons-material/HandshakeRounded";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import SportsEsportsRoundedIcon from "@mui/icons-material/SportsEsportsRounded";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Chess, Square } from "chess.js";
import { useNavigate, useParams } from "react-router-dom";
import { apiClient, getApiErrorCode, getApiErrorStatus } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { BoardSquare, START_FEN } from "../chess/board";
import { GameSyncSnapshot, LiveStateSnapshot, mergeMoves, parseGameSync, parseLiveState } from "../chess/live";
import {
  extractChatMessages,
  extractChallengeList,
  extractGame,
  extractMoves,
  extractProfile,
  formatGameResultForViewer,
  formatTimeControl,
  getPlayerSide,
  getUserLabel,
  normalizeMove,
} from "../chess/normalize";
import { ChessBoard } from "../components/ChessBoard";
import { getErrorMessage } from "../utils/error";

interface PendingPromotion {
  from: BoardSquare;
  to: BoardSquare;
}

function formatClock(milliseconds: number | null) {
  if (milliseconds === null) return "--:--";
  const safeMs = Math.max(0, milliseconds);
  const totalSeconds = Math.floor(safeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (safeMs < 10_000) {
    const tenths = Math.floor((safeMs % 1000) / 100);
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${tenths}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function getKingSquareInCheck(chess: Chess): BoardSquare | null {
  if (!chess.isCheck()) return null;
  const checkedColor = chess.turn();
  const board = chess.board();
  for (let rank = 0; rank < board.length; rank += 1) {
    for (let file = 0; file < board[rank].length; file += 1) {
      const piece = board[rank][file];
      if (!piece || piece.type !== "k" || piece.color !== checkedColor) continue;
      const square = `${String.fromCharCode(97 + file)}${8 - rank}` as BoardSquare;
      return square;
    }
  }
  return null;
}

function timeControlFromGame(timeControl: string | null, incrementMs: number | null) {
  if (timeControl) return formatTimeControl(timeControl);
  if (incrementMs === null) return "Live";
  return `+${Math.floor(incrementMs / 1000)}`;
}

function socialLabel(displayName: string | null, username: string | null, userId: string | null) {
  return displayName ?? username ?? (userId ? `Player ${userId.slice(0, 6)}` : "Player");
}

function normalizeSyncState(payload: unknown): GameSyncSnapshot | null {
  try {
    return parseGameSync(payload);
  } catch {
    return null;
  }
}

function normalizeState(payload: unknown): LiveStateSnapshot | null {
  try {
    return parseLiveState(payload);
  } catch {
    return null;
  }
}

function ClockBanner({
  label,
  rating,
  avatarUrl,
  isActive,
  isYou,
  time,
}: {
  label: string;
  rating: number | null;
  avatarUrl: string | null;
  isActive: boolean;
  isYou: boolean;
  time: string;
}) {
  return (
    <Card
      sx={{
        borderRadius: 1.5,
        border: "1px solid",
        borderColor: isActive ? "success.main" : "divider",
        boxShadow: isActive ? "0 0 0 1px rgba(92, 215, 137, 0.35)" : "none",
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center" px={1.5} py={1.1}>
        <Stack direction="row" spacing={1} alignItems="center" minWidth={0}>
          <Avatar src={avatarUrl ?? undefined} sx={{ width: 30, height: 30, bgcolor: "primary.main" }}>
            {label.slice(0, 1).toUpperCase()}
          </Avatar>
          <Stack minWidth={0}>
            <Typography fontWeight={700} noWrap>
              {label}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {rating ?? "--"}
              {isYou ? " • You" : ""}
            </Typography>
          </Stack>
        </Stack>
        <Chip
          label={time}
          color={isActive ? "success" : "default"}
          sx={{ fontWeight: 700, minWidth: 90, justifyContent: "center" }}
        />
      </Stack>
    </Card>
  );
}

type OutcomeKind = "win" | "loss" | "draw";

interface OutcomeSnapshot {
  kind: OutcomeKind;
  title: string;
  subtitle: string;
  reason: "result" | "checkmate" | "timeout" | "draw";
}

function resultWinnerSide(result: string | null): "white" | "black" | null {
  if (!result) return null;
  if (result === "white_win") return "white";
  if (result === "black_win") return "black";
  return null;
}

function parseTimeoutSide(
  timeoutBy: string | null,
  whiteId: string | null,
  blackId: string | null,
): "white" | "black" | null {
  const text = timeoutBy?.trim().toLowerCase();
  if (!text) return null;
  if (text === "w" || text === "white" || (whiteId && text === whiteId.toLowerCase())) return "white";
  if (text === "b" || text === "black" || (blackId && text === blackId.toLowerCase())) return "black";
  return null;
}

function isTerminalStatus(status: string | null | undefined) {
  return status === "finished" || status === "aborted";
}

function getActionErrorMessage(error: unknown) {
  const code = getApiErrorCode(error);
  if (!code) return getErrorMessage(error);

  if (code === "wrong_turn") return "It is not your turn.";
  if (code === "invalid_move") return "That move is not legal.";
  if (code === "time_expired") return "Move rejected because time has expired.";
  if (code === "invalid_game_state") return "This game is no longer in an active state.";
  if (code === "not_a_participant") return "You are not a participant in this game.";
  if (code === "game_not_found") return "Game not found.";
  return getErrorMessage(error);
}

function resolveComponent(
  candidate: unknown,
  fallback: (props: Record<string, unknown>) => ReactNode | null,
) {
  if (typeof candidate === "function") {
    return candidate as (props: Record<string, unknown>) => ReactNode;
  }
  if (candidate && typeof candidate === "object") {
    const marker = (candidate as { $$typeof?: unknown }).$$typeof;
    if (typeof marker === "symbol") {
      return candidate as (props: Record<string, unknown>) => ReactNode;
    }
  }
  return fallback;
}

function renderOptionalIcon(candidate: unknown) {
  const IconComponent = resolveComponent(candidate, () => null);
  return createElement(IconComponent);
}

export function GameDetailPage() {
  const params = useParams();
  const gameId = params.gameId ?? "";
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { fetchMe, user } = useAuth();
  const GridLayout = resolveComponent(Grid, (props) => <Box {...props} />);

  const [selectedSquare, setSelectedSquare] = useState<BoardSquare | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);
  const [chatMessage, setChatMessage] = useState("");
  const [flipBoard, setFlipBoard] = useState(false);
  const [liveState, setLiveState] = useState<LiveStateSnapshot | null>(null);
  const [moves, setMoves] = useState<ReturnType<typeof extractMoves>>([]);
  const [clockTick, setClockTick] = useState(Date.now());
  const [clockAnchor, setClockAnchor] = useState(Date.now());
  const [gameOverDialogOpen, setGameOverDialogOpen] = useState(false);
  const shownOutcomeRef = useRef<string | null>(null);
  const syncPlyRef = useRef(0);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const lastSeenChatIdRef = useRef<string | null>(null);
  const [syncUnavailable, setSyncUnavailable] = useState(false);
  const [chatUnavailable, setChatUnavailable] = useState(false);
  const [rematchSent, setRematchSent] = useState(false);

  const meQuery = useQuery({
    queryKey: ["play", "me"],
    queryFn: fetchMe,
  });

  const stateQuery = useQuery({
    queryKey: ["play", "state", gameId],
    queryFn: () => apiClient.getGameState(gameId),
    enabled: Boolean(gameId),
    refetchInterval: (query) => {
      const parsed = normalizeState(query.state.data);
      if (isTerminalStatus(parsed?.game?.status)) {
        return false;
      }
      return syncUnavailable ? 2500 : 30_000;
    },
  });

  const gameQuery = useQuery({
    queryKey: ["play", "game", gameId],
    queryFn: () => apiClient.getGame(gameId),
    enabled: Boolean(gameId),
  });

  const movesQuery = useQuery({
    queryKey: ["play", "moves", gameId],
    queryFn: () => apiClient.listMoves(gameId),
    enabled: Boolean(gameId),
    refetchInterval: syncUnavailable ? 2500 : false,
  });

  const chatQuery = useQuery({
    queryKey: ["play", "chat", gameId],
    queryFn: () => apiClient.listChat(gameId, { limit: 100, offset: 0 }),
    enabled: Boolean(gameId) && !chatUnavailable,
    refetchInterval: 4000,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: true,
    staleTime: 0,
    retry: (failureCount, error) => {
      const status = getApiErrorStatus(error);
      if (status === 404) return false;
      return failureCount < 2;
    },
  });

  const profile = useMemo(() => extractProfile(meQuery.data ?? user), [meQuery.data, user]);
  const fallbackGame = useMemo(() => extractGame(gameQuery.data), [gameQuery.data]);
  const game = liveState?.game ?? fallbackGame;

  const side = useMemo(() => {
    if (liveState?.myColor) return liveState.myColor;
    if (!game) return null;
    return getPlayerSide(game, profile.id);
  }, [game, liveState?.myColor, profile.id]);

  const whiteId = game?.white.id ?? null;
  const blackId = game?.black.id ?? null;

  const whiteUserQuery = useQuery({
    queryKey: ["play", "user", whiteId],
    queryFn: () => apiClient.getUser(whiteId as string),
    enabled: Boolean(whiteId && whiteId !== profile.id),
    staleTime: 120_000,
  });

  const blackUserQuery = useQuery({
    queryKey: ["play", "user", blackId],
    queryFn: () => apiClient.getUser(blackId as string),
    enabled: Boolean(blackId && blackId !== profile.id),
    staleTime: 120_000,
  });

  const whiteProfile = useMemo(
    () => (whiteId && whiteId === profile.id ? profile : extractProfile(whiteUserQuery.data)),
    [profile, whiteId, whiteUserQuery.data],
  );
  const blackProfile = useMemo(
    () => (blackId && blackId === profile.id ? profile : extractProfile(blackUserQuery.data)),
    [blackId, blackUserQuery.data, profile],
  );

  useEffect(() => {
    const parsed = normalizeState(stateQuery.data);
    if (!parsed) return;
    setLiveState(parsed);
    setClockAnchor(Date.now());
    const lastMoveFromState = parsed.lastMove;
    if (lastMoveFromState) {
      setMoves((current) => mergeMoves(current, [lastMoveFromState]));
      syncPlyRef.current = Math.max(syncPlyRef.current, lastMoveFromState.ply);
    }
  }, [stateQuery.data]);

  useEffect(() => {
    const baseMoves = extractMoves(movesQuery.data);
    if (baseMoves.length === 0) return;
    setMoves((current) => mergeMoves(current, baseMoves));
    syncPlyRef.current = Math.max(syncPlyRef.current, baseMoves[baseMoves.length - 1].ply);
  }, [movesQuery.data]);

  const shouldPollSync = Boolean(gameId) && !isTerminalStatus(game?.status) && !syncUnavailable;

  useEffect(() => {
    if (!gameId || !shouldPollSync) return;
    let cancelled = false;

    async function pollSync() {
      while (!cancelled) {
        try {
          const payload = await apiClient.syncGame(gameId, {
            since_ply: syncPlyRef.current,
            wait_ms: 12000,
          });
          if (cancelled) return;

          const parsed = normalizeSyncState(payload);
          if (!parsed) {
            await new Promise((resolve) => setTimeout(resolve, 500));
            continue;
          }

          if (parsed.state) {
            setLiveState(parsed.state);
            setClockAnchor(Date.now());
          }

          if (parsed.hasUpdates && parsed.moves.length > 0) {
            setMoves((current) => mergeMoves(current, parsed.moves));
          }

          syncPlyRef.current = Math.max(syncPlyRef.current, parsed.latestPly);

          if (isTerminalStatus(parsed.state?.game?.status)) {
            void queryClient.invalidateQueries({ queryKey: ["layout", "active-game-redirect"] });
            void queryClient.invalidateQueries({ queryKey: ["home", "games", "current"] });
            void queryClient.invalidateQueries({ queryKey: ["queue", "current-game"] });
            void queryClient.invalidateQueries({ queryKey: ["history"] });
            return;
          }

          await new Promise((resolve) => setTimeout(resolve, 200));
        } catch (error) {
          if (cancelled) return;
          const status = getApiErrorStatus(error);
          if (status === 404) {
            setSyncUnavailable(true);
            return;
          }
          await new Promise((resolve) => setTimeout(resolve, 1200));
        }
      }
    }

    void pollSync();
    return () => {
      cancelled = true;
    };
  }, [gameId, queryClient, shouldPollSync]);

  useEffect(() => {
    const status = getApiErrorStatus(chatQuery.error);
    if (status === 404) {
      setChatUnavailable(true);
    }
  }, [chatQuery.error]);

  useEffect(() => {
    const interval = window.setInterval(() => setClockTick(Date.now()), 100);
    return () => window.clearInterval(interval);
  }, []);

  const turn = liveState?.turn ?? game?.turn ?? null;
  const isGameActive = game?.status === "active";
  const isMyTurn = liveState?.isMyTurn ?? Boolean(side && turn && ((side === "white" && turn === "w") || (side === "black" && turn === "b")));
  const canMove = Boolean(game && side && isGameActive && isMyTurn);

  const boardOrientation = useMemo(() => {
    const base = side === "black" ? "black" : "white";
    if (!flipBoard) return base;
    return base === "white" ? "black" : "white";
  }, [flipBoard, side]);

  const lastMove = useMemo(() => {
    const latest = moves[moves.length - 1];
    if (latest?.from && latest?.to) {
      return { from: latest.from, to: latest.to };
    }
    if (liveState?.lastMove?.from && liveState?.lastMove?.to) {
      return { from: liveState.lastMove.from, to: liveState.lastMove.to };
    }
    return null;
  }, [liveState?.lastMove?.from, liveState?.lastMove?.to, moves]);

  const boardFen = useMemo(() => {
    const moveFen = moves[moves.length - 1]?.fen;
    const liveFen = liveState?.lastMove?.fen ?? liveState?.game?.fen;
    const gameFen = game?.fen;
    return moveFen ?? liveFen ?? gameFen ?? START_FEN;
  }, [game?.fen, liveState?.game?.fen, liveState?.lastMove?.fen, moves]);

  const chess = useMemo(() => {
    const instance = new Chess();
    try {
      instance.load(boardFen);
    } catch {
      instance.reset();
    }
    return instance;
  }, [boardFen]);

  const renderedFen = useMemo(() => {
    try {
      return chess.fen();
    } catch {
      return START_FEN;
    }
  }, [chess]);

  const checkedSquare = useMemo(() => getKingSquareInCheck(chess), [chess]);

  const legalTargets = useMemo(() => {
    if (!selectedSquare || !canMove) return [];
    try {
      return chess
        .moves({ square: selectedSquare as Square, verbose: true })
        .map((move) => move.to as BoardSquare);
    } catch {
      return [];
    }
  }, [canMove, chess, selectedSquare]);

  const whiteActive = turn === "w" && isGameActive;
  const blackActive = turn === "b" && isGameActive;

  const whiteClockBase = liveState?.whiteTimeLeftMs ?? game?.whiteTimeLeftMs ?? null;
  const blackClockBase = liveState?.blackTimeLeftMs ?? game?.blackTimeLeftMs ?? null;

  const whiteClock = useMemo(() => {
    if (whiteClockBase === null) return null;
    if (!whiteActive) return whiteClockBase;
    return Math.max(0, whiteClockBase - (clockTick - clockAnchor));
  }, [clockAnchor, clockTick, whiteActive, whiteClockBase]);

  const blackClock = useMemo(() => {
    if (blackClockBase === null) return null;
    if (!blackActive) return blackClockBase;
    return Math.max(0, blackClockBase - (clockTick - clockAnchor));
  }, [blackActive, blackClockBase, clockAnchor, clockTick]);

  const timeoutLoserSide = useMemo(() => {
    const fromServer = parseTimeoutSide(liveState?.timeoutBy ?? null, whiteId, blackId);
    if (fromServer) return fromServer;
    if (isGameActive && whiteClock !== null && whiteClock <= 0) return "white";
    if (isGameActive && blackClock !== null && blackClock <= 0) return "black";
    return null;
  }, [blackClock, blackId, isGameActive, liveState?.timeoutBy, whiteClock, whiteId]);

  const checkmateLoserSide = useMemo(() => {
    if (!chess.isCheckmate()) return null;
    return chess.turn() === "w" ? "white" : "black";
  }, [chess]);

  const derivedOutcome = useMemo<OutcomeSnapshot | null>(() => {
    const explicitWinner = resultWinnerSide(game?.result ?? null);
    if (explicitWinner) {
      if (!side) {
        return {
          kind: "draw",
          title: explicitWinner === "white" ? "White Wins" : "Black Wins",
          subtitle: "Game finished.",
          reason: "result",
        };
      }
      const isWinner =
        (explicitWinner === "white" && side === "white") ||
        (explicitWinner === "black" && side === "black");
      return {
        kind: isWinner ? "win" : "loss",
        title: isWinner ? "You Win" : "You Lose",
        subtitle: "Game finished.",
        reason: "result",
      };
    }

    if (game?.result === "draw" || chess.isStalemate() || chess.isDraw()) {
      return {
        kind: "draw",
        title: "Draw",
        subtitle: chess.isStalemate() ? "Stalemate." : "Game drawn.",
        reason: "draw",
      };
    }

    if (timeoutLoserSide) {
      if (!side) {
        const winnerLabel = timeoutLoserSide === "white" ? "Black Wins" : "White Wins";
        return {
          kind: "draw",
          title: winnerLabel,
          subtitle: "Opponent flagged on time.",
          reason: "timeout",
        };
      }
      const youLost =
        (timeoutLoserSide === "white" && side === "white") ||
        (timeoutLoserSide === "black" && side === "black");
      return {
        kind: youLost ? "loss" : "win",
        title: youLost ? "You Lose" : "You Win",
        subtitle: "Time ran out.",
        reason: "timeout",
      };
    }

    if (checkmateLoserSide) {
      if (!side) {
        const winnerLabel = checkmateLoserSide === "white" ? "Black Wins" : "White Wins";
        return {
          kind: "draw",
          title: winnerLabel,
          subtitle: "Checkmate.",
          reason: "checkmate",
        };
      }
      const youLost =
        (checkmateLoserSide === "white" && side === "white") ||
        (checkmateLoserSide === "black" && side === "black");
      return {
        kind: youLost ? "loss" : "win",
        title: youLost ? "You Lose" : "You Win",
        subtitle: "Checkmate.",
        reason: "checkmate",
      };
    }

    return null;
  }, [checkmateLoserSide, chess, game?.result, side, timeoutLoserSide]);

  const isGameOver = !isGameActive || Boolean(derivedOutcome);
  const canMoveNow = canMove && !isGameOver;
  const gameOutcomeKey = derivedOutcome
    ? `${gameId}:${derivedOutcome.kind}:${derivedOutcome.reason}:${game?.result ?? "none"}:${moves.length}`
    : null;

  const challengesQuery = useQuery({
    queryKey: ["play", "challenges", gameId],
    queryFn: () => apiClient.listChallenges({ limit: 50, offset: 0 }),
    enabled: Boolean(gameId) && isGameOver,
    refetchInterval: isGameOver ? 5000 : false,
    staleTime: 1000,
  });

  const challengeList = useMemo(
    () => extractChallengeList(challengesQuery.data),
    [challengesQuery.data],
  );

  const incomingRematchChallenge = useMemo(() => {
    return challengeList.incoming.find((challenge) => {
      return challenge.sourceGameId === gameId && (challenge.status ?? "").toLowerCase() === "pending";
    }) ?? null;
  }, [challengeList.incoming, gameId]);

  useEffect(() => {
    if (!gameOutcomeKey || !derivedOutcome) return;
    if (shownOutcomeRef.current === gameOutcomeKey) return;
    shownOutcomeRef.current = gameOutcomeKey;
    setGameOverDialogOpen(true);
  }, [derivedOutcome, gameOutcomeKey]);

  useEffect(() => {
    if (!isTerminalStatus(game?.status)) return;
    void queryClient.invalidateQueries({ queryKey: ["layout", "active-game-redirect"] });
    void queryClient.invalidateQueries({ queryKey: ["home", "games", "current"] });
    void queryClient.invalidateQueries({ queryKey: ["queue", "current-game"] });
    void queryClient.invalidateQueries({ queryKey: ["history"] });
  }, [game?.status, queryClient]);

  useEffect(() => {
    if (isGameOver) {
      setSelectedSquare(null);
    }
  }, [isGameOver]);

  const whiteLabel = getUserLabel({
    id: whiteId ?? game?.white.id ?? null,
    displayName: whiteProfile.displayName ?? game?.white.displayName ?? null,
    username: whiteProfile.username ?? game?.white.username ?? null,
  });
  const blackLabel = getUserLabel({
    id: blackId ?? game?.black.id ?? null,
    displayName: blackProfile.displayName ?? game?.black.displayName ?? null,
    username: blackProfile.username ?? game?.black.username ?? null,
  });

  const topSeat = side === "black"
    ? {
        color: "white" as const,
        label: whiteLabel,
        rating: game?.white.rating ?? whiteProfile.rating ?? null,
        avatar: whiteProfile.avatarUrl ?? game?.white.avatarUrl ?? null,
        clock: formatClock(whiteClock),
        active: whiteActive,
        isYou: Boolean(profile.id && whiteId === profile.id),
      }
    : {
        color: "black" as const,
        label: blackLabel,
        rating: game?.black.rating ?? blackProfile.rating ?? null,
        avatar: blackProfile.avatarUrl ?? game?.black.avatarUrl ?? null,
        clock: formatClock(blackClock),
        active: blackActive,
        isYou: Boolean(profile.id && blackId === profile.id),
      };

  const bottomSeat = side === "black"
    ? {
        color: "black" as const,
        label: blackLabel,
        rating: game?.black.rating ?? blackProfile.rating ?? null,
        avatar: blackProfile.avatarUrl ?? game?.black.avatarUrl ?? null,
        clock: formatClock(blackClock),
        active: blackActive,
        isYou: Boolean(profile.id && blackId === profile.id),
      }
    : {
        color: "white" as const,
        label: whiteLabel,
        rating: game?.white.rating ?? whiteProfile.rating ?? null,
        avatar: whiteProfile.avatarUrl ?? game?.white.avatarUrl ?? null,
        clock: formatClock(whiteClock),
        active: whiteActive,
        isYou: Boolean(profile.id && whiteId === profile.id),
      };

  const moveRows = useMemo(() => {
    const rows: Array<{ ply: number; white: string; black: string }> = [];
    const sorted = [...moves].sort((a, b) => a.ply - b.ply);
    for (let index = 0; index < sorted.length; index += 2) {
      rows.push({
        ply: Math.floor(index / 2) + 1,
        white: sorted[index]?.notation ?? "",
        black: sorted[index + 1]?.notation ?? "",
      });
    }
    return rows;
  }, [moves]);

  const totalMoves = moves.length;
  const gameStartedAt = game?.createdAt ?? null;
  const gameEndedAt = game?.updatedAt ?? null;
  const gameDurationSeconds = useMemo(() => {
    if (!gameStartedAt || !gameEndedAt) return null;
    const start = new Date(gameStartedAt).getTime();
    const end = new Date(gameEndedAt).getTime();
    if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
    return Math.floor((end - start) / 1000);
  }, [gameEndedAt, gameStartedAt]);

  const chatMessages = useMemo(
    () => extractChatMessages(chatQuery.data, profile.id),
    [chatQuery.data, profile.id],
  );

  useEffect(() => {
    if (chatMessages.length === 0) return;
    const latestId = chatMessages[chatMessages.length - 1]?.id ?? null;
    if (!latestId || latestId === lastSeenChatIdRef.current) return;
    lastSeenChatIdRef.current = latestId;
    const container = chatScrollRef.current;
    if (!container) return;
    container.scrollTop = container.scrollHeight;
  }, [chatMessages]);

  const moveMutation = useMutation({
    mutationFn: (move: string) => apiClient.makeMove(gameId, { move }),
    onSuccess: (payload) => {
      const maybeMove = normalizeMove(payload, moves.length);
      setMoves((current) => mergeMoves(current, [maybeMove]));
      syncPlyRef.current = Math.max(syncPlyRef.current, maybeMove.ply);
      setSelectedSquare(null);
      setPendingPromotion(null);
      void stateQuery.refetch();
      queryClient.invalidateQueries({ queryKey: ["play", "chat", gameId] });
    },
  });

  const resignMutation = useMutation({
    mutationFn: () => apiClient.resignGame(gameId),
    onSuccess: () => {
      void stateQuery.refetch();
      void gameQuery.refetch();
      queryClient.invalidateQueries({ queryKey: ["history"] });
    },
  });

  const drawMutation = useMutation({
    mutationFn: () => apiClient.finishGame(gameId, { result: "draw" }),
    onSuccess: () => {
      void stateQuery.refetch();
      void gameQuery.refetch();
    },
  });

  const abortMutation = useMutation({
    mutationFn: () => apiClient.abortGame(gameId),
    onSuccess: () => {
      void stateQuery.refetch();
      void gameQuery.refetch();
    },
  });

  const rematchMutation = useMutation({
    mutationFn: () =>
      apiClient.requestRematch(gameId, {
        time_control: game?.timeControl ?? undefined,
        is_rated: game?.isRated,
      }),
    onSuccess: () => {
      setRematchSent(true);
      void queryClient.invalidateQueries({ queryKey: ["friends"] });
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const acceptIncomingRematchMutation = useMutation({
    mutationFn: (challengeId: string) => apiClient.acceptChallenge(challengeId),
    onSuccess: (payload) => {
      void queryClient.invalidateQueries({ queryKey: ["friends"] });
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      void challengesQuery.refetch();

      const payloadRecord = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : null;
      const rematchGame = extractGame(payloadRecord?.game);
      if (rematchGame?.id) {
        navigate(`/play/${encodeURIComponent(rematchGame.id)}`);
      }
    },
  });

  const declineIncomingRematchMutation = useMutation({
    mutationFn: (challengeId: string) => apiClient.declineChallenge(challengeId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["friends"] });
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      void challengesQuery.refetch();
    },
  });

  const sendChatMutation = useMutation({
    mutationFn: (message: string) => apiClient.sendChat(gameId, { message }),
    onSuccess: () => {
      setChatMessage("");
      void chatQuery.refetch();
    },
    onError: (error) => {
      if (getApiErrorStatus(error) === 404) {
        setChatUnavailable(true);
      }
    },
  });

  useEffect(() => {
    if (!moveMutation.isError) return;
    const code = getApiErrorCode(moveMutation.error);
    if (!code) return;
    if (code === "wrong_turn" || code === "time_expired" || code === "invalid_game_state") {
      void stateQuery.refetch();
      void gameQuery.refetch();
      void movesQuery.refetch();
    }
  }, [
    gameQuery,
    moveMutation.error,
    moveMutation.isError,
    movesQuery,
    stateQuery,
  ]);

  const submitMove = (move: string) => {
    const trimmed = move.trim().toLowerCase();
    if (!trimmed || !gameId || moveMutation.isPending) return;
    moveMutation.mutate(trimmed);
  };

  const tryMove = (from: BoardSquare, to: BoardSquare, promotion?: "q" | "r" | "b" | "n") => {
    if (!canMoveNow) return false;

    let candidates: ReturnType<Chess["moves"]> = [];
    try {
      candidates = chess.moves({ square: from as Square, verbose: true });
    } catch {
      return false;
    }

    const matching = candidates.filter((move) => move.to === to);
    if (matching.length === 0) return false;

    if (matching.some((move) => move.promotion) && !promotion) {
      setPendingPromotion({ from, to });
      return false;
    }

    const targetMove = promotion
      ? matching.find((move) => move.promotion === promotion)
      : matching[0];

    if (!targetMove) return false;

    submitMove(`${from}${to}${targetMove.promotion ?? ""}`);
    return true;
  };

  const handleSquareClick = (square: BoardSquare) => {
    if (!canMoveNow) return;

    if (!selectedSquare) {
      const piece = chess.get(square as Square);
      if (!piece) return;
      if (side === "white" && piece.color !== "w") return;
      if (side === "black" && piece.color !== "b") return;
      setSelectedSquare(square);
      return;
    }

    if (selectedSquare === square) {
      setSelectedSquare(null);
      return;
    }

    const selectedPiece = chess.get(selectedSquare as Square);
    const clickedPiece = chess.get(square as Square);
    if (selectedPiece && clickedPiece && selectedPiece.color === clickedPiece.color) {
      setSelectedSquare(square);
      return;
    }

    const moved = tryMove(selectedSquare, square);
    if (moved) {
      setSelectedSquare(null);
    }
  };

  const handlePieceDrop = (from: BoardSquare, to: BoardSquare) => {
    setSelectedSquare(null);
    return tryMove(from, to);
  };

  const handleSendChat = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = chatMessage.trim();
    if (!text || chatUnavailable) return;
    sendChatMutation.mutate(text);
  };

  const actionError =
    moveMutation.error ??
    resignMutation.error ??
    drawMutation.error ??
    abortMutation.error ??
    rematchMutation.error ??
    acceptIncomingRematchMutation.error ??
    declineIncomingRematchMutation.error ??
    null;
  const rematchResolutionPending =
    acceptIncomingRematchMutation.isPending || declineIncomingRematchMutation.isPending;
  const incomingRematchFrom = incomingRematchChallenge
    ? socialLabel(
        incomingRematchChallenge.challenger.displayName,
        incomingRematchChallenge.challenger.username,
        incomingRematchChallenge.challenger.userId,
      )
    : null;

  if (!gameId) {
    return (
      <Box sx={{ p: 2 }}>
        <Alert severity="warning">Missing game ID.</Alert>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        height: "100%",
        width: "100%",
        overflow: "hidden",
        px: { xs: 1, md: 1.5 },
        py: { xs: 1, md: 1.2 },
      }}
    >
      {stateQuery.isError || gameQuery.isError ? (
        <Alert severity="error" sx={{ mb: 1 }}>
          {getErrorMessage(stateQuery.error ?? gameQuery.error)}
        </Alert>
      ) : null}
      {syncUnavailable ? (
        <Alert severity="info" sx={{ mb: 1 }}>
          Live sync endpoint is unavailable on this backend. Using state/moves polling fallback.
        </Alert>
      ) : null}
      {rematchSent ? (
        <Alert severity="success" sx={{ mb: 1 }}>
          Rematch request sent. Your opponent will receive a challenge notification.
        </Alert>
      ) : null}

      <GridLayout container spacing={1.1} sx={{ height: "100%", flexWrap: "nowrap" }}>
        <GridLayout
          size={2}
          sx={{
            minWidth: 190,
            maxWidth: 222,
            display: { xs: "none", lg: "block" },
            height: "100%",
            overflow: "auto",
            pr: 0.6,
          }}
        >
          <Stack spacing={1}>
            <Card sx={{ borderRadius: 1.5, p: 1.2 }}>
              <Stack spacing={1}>
                <Typography variant="subtitle2" fontWeight={700}>
                  Match Controls
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {timeControlFromGame(game?.timeControl ?? null, game?.incrementMs ?? null)}
                </Typography>
                <Stack direction="row" spacing={0.8} flexWrap="wrap" useFlexGap>
                  {game ? <Chip size="small" label={game.isRated ? "Rated" : "Casual"} /> : null}
                  {game ? <Chip size="small" label={game.status} /> : null}
                  {game ? <Chip size="small" label={formatGameResultForViewer(game, profile.id)} /> : null}
                </Stack>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => setFlipBoard((v) => !v)}
                  startIcon={renderOptionalIcon(CompareArrowsRoundedIcon)}
                >
                  Flip Board
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => abortMutation.mutate()}
                  disabled={!isGameActive || totalMoves > 1 || abortMutation.isPending || isGameOver}
                  startIcon={renderOptionalIcon(FlagRoundedIcon)}
                >
                  Abort
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  color="warning"
                  onClick={() => drawMutation.mutate()}
                  disabled={!isGameActive || drawMutation.isPending || isGameOver}
                  startIcon={renderOptionalIcon(HandshakeRoundedIcon)}
                >
                  Offer Draw
                </Button>
                <Button
                  size="small"
                  variant="contained"
                  color="error"
                  onClick={() => resignMutation.mutate()}
                  disabled={!isGameActive || resignMutation.isPending || isGameOver}
                  startIcon={renderOptionalIcon(FlagRoundedIcon)}
                >
                  Resign
                </Button>
                <Typography variant="caption" color="text.secondary">
                  {isMyTurn ? "Your move." : "Opponent to move."}
                </Typography>
              </Stack>
            </Card>

            {isGameOver && derivedOutcome ? (
              <Card sx={{ borderRadius: 1.5, p: 1.2, border: "1px solid", borderColor: "divider" }}>
                <Stack spacing={1.1}>
                  <Typography variant="subtitle2" fontWeight={800}>
                    {derivedOutcome.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {derivedOutcome.subtitle}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Moves: {totalMoves}
                  </Typography>
                  {gameDurationSeconds !== null ? (
                    <Typography variant="caption" color="text.secondary">
                      Duration: {Math.floor(gameDurationSeconds / 60)}m {gameDurationSeconds % 60}s
                    </Typography>
                  ) : null}
                  <Stack spacing={0.8}>
                    {incomingRematchChallenge ? (
                      <>
                        <Alert severity="info" sx={{ py: 0 }}>
                          {incomingRematchFrom} requested a rematch.
                        </Alert>
                        <Typography variant="caption" color="text.secondary">
                          {formatTimeControl(incomingRematchChallenge.timeControl)} • {incomingRematchChallenge.isRated ? "Rated" : "Casual"}
                        </Typography>
                        <Button
                          size="small"
                          variant="contained"
                          onClick={() => incomingRematchChallenge.id && acceptIncomingRematchMutation.mutate(incomingRematchChallenge.id)}
                          disabled={!incomingRematchChallenge.id || rematchResolutionPending}
                          startIcon={renderOptionalIcon(SportsEsportsRoundedIcon)}
                        >
                          {acceptIncomingRematchMutation.isPending ? "Starting..." : "Accept Rematch"}
                        </Button>
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => incomingRematchChallenge.id && declineIncomingRematchMutation.mutate(incomingRematchChallenge.id)}
                          disabled={!incomingRematchChallenge.id || rematchResolutionPending}
                        >
                          {declineIncomingRematchMutation.isPending ? "Declining..." : "Decline Rematch"}
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="small"
                        variant="contained"
                        onClick={() => rematchMutation.mutate()}
                        disabled={rematchMutation.isPending}
                        startIcon={renderOptionalIcon(SportsEsportsRoundedIcon)}
                      >
                        {rematchMutation.isPending ? "Sending..." : "Request Rematch"}
                      </Button>
                    )}
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => navigate("/home")}
                    >
                      Home
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => setGameOverDialogOpen(false)}
                    >
                      View Board
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => navigate("/queue")}
                      startIcon={renderOptionalIcon(SportsEsportsRoundedIcon)}
                    >
                      Play Again
                    </Button>
                  </Stack>
                </Stack>
              </Card>
            ) : null}
          </Stack>
        </GridLayout>

        <GridLayout
          size={7.8}
          sx={{
            minWidth: 0,
            flex: 1,
            height: "100%",
            display: "flex",
            justifyContent: "center",
            alignItems: "flex-start",
            px: { xs: 0.2, md: 0.6 },
            pt: { xs: 0.2, md: 0.4 },
          }}
        >
          <Stack
            spacing={1}
            sx={{
              width: "100%",
              maxWidth: {
                xs: "min(calc(100vw - 16px), calc(100vh - 190px))",
                lg: "min(calc(100vw - 560px), calc(100vh - 190px))",
              },
              minWidth: { xs: 290, md: 420 },
            }}
          >
            <ClockBanner
              label={topSeat.label}
              rating={topSeat.rating}
              avatarUrl={topSeat.avatar}
              isActive={topSeat.active}
              isYou={topSeat.isYou}
              time={topSeat.clock}
            />

            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Chip
                size="small"
                label={
                  isGameOver
                    ? derivedOutcome?.title ?? "Game over"
                    : isMyTurn
                      ? "Your turn"
                      : "Opponent turn"
                }
                color={isGameOver ? "default" : isMyTurn ? "success" : "warning"}
              />
              <Typography variant="caption" color="text.secondary">
                {timeControlFromGame(game?.timeControl ?? null, game?.incrementMs ?? null)}
              </Typography>
            </Stack>

            <Box sx={{ width: "100%", aspectRatio: "1 / 1" }}>
              <ChessBoard
                fen={renderedFen}
                orientation={boardOrientation}
                selectedSquare={selectedSquare}
                highlightedSquares={legalTargets}
                lastMove={lastMove}
                checkedSquare={checkedSquare}
                disabled={!canMoveNow || moveMutation.isPending}
                draggablePieceColor={side === "white" ? "w" : side === "black" ? "b" : null}
                onSquareClick={handleSquareClick}
                onPieceDrop={handlePieceDrop}
              />
            </Box>

            <ClockBanner
              label={bottomSeat.label}
              rating={bottomSeat.rating}
              avatarUrl={bottomSeat.avatar}
              isActive={bottomSeat.active}
              isYou={bottomSeat.isYou}
              time={bottomSeat.clock}
            />
          </Stack>
        </GridLayout>

        <GridLayout
          size={2.2}
          sx={{
            minWidth: 240,
            maxWidth: 306,
            display: { xs: "none", lg: "block" },
            height: "100%",
            overflow: "hidden",
            pl: 0.4,
          }}
        >
          <Stack spacing={1} sx={{ height: "100%" }}>
            <Card sx={{ borderRadius: 1.5, p: 1.1 }}>
              <Typography variant="subtitle2" fontWeight={700}>
                Move List
              </Typography>
              <Box
                sx={{
                  mt: 1,
                  maxHeight: "38vh",
                  overflowY: "auto",
                  border: "1px solid",
                  borderColor: "divider",
                  borderRadius: 1,
                }}
              >
                {moveRows.length === 0 ? (
                  <Typography variant="body2" color="text.secondary" px={1.2} py={1}>
                    No moves yet.
                  </Typography>
                ) : (
                  moveRows.map((row, index) => (
                    <Stack
                      key={`${row.ply}-${index}`}
                      direction="row"
                      spacing={1}
                      sx={{
                        px: 1,
                        py: 0.6,
                        borderBottom: "1px solid",
                        borderColor: "divider",
                        bgcolor: index === moveRows.length - 1 ? "action.selected" : "transparent",
                      }}
                    >
                      <Typography width={28} color="text.secondary" variant="body2">
                        {row.ply}.
                      </Typography>
                      <Typography width={64} variant="body2">
                        {row.white || "-"}
                      </Typography>
                      <Typography width={64} color="text.secondary" variant="body2">
                        {row.black || ""}
                      </Typography>
                    </Stack>
                  ))
                )}
              </Box>
            </Card>

            <Card sx={{ borderRadius: 1.5, p: 1.1, flex: 1, minHeight: 0 }}>
              <Stack sx={{ height: "100%" }} spacing={1}>
                <Typography variant="subtitle2" fontWeight={700}>
                  Chat
                </Typography>
                {chatUnavailable ? (
                  <Alert severity="info" sx={{ py: 0 }}>
                    Chat endpoint is unavailable on this backend.
                  </Alert>
                ) : null}
                <Box
                  ref={chatScrollRef}
                  sx={{
                    flex: 1,
                    minHeight: 0,
                    overflowY: "auto",
                    border: "1px solid",
                    borderColor: "divider",
                    borderRadius: 1,
                    p: 0.8,
                  }}
                >
                  {chatMessages.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">
                      No messages yet.
                    </Typography>
                  ) : (
                    <Stack spacing={0.7}>
                      {chatMessages.map((message) => (
                        <Stack key={message.id} alignItems={message.mine ? "flex-end" : "flex-start"}>
                          <Stack
                            direction={message.mine ? "row-reverse" : "row"}
                            spacing={0.8}
                            alignItems="flex-end"
                            sx={{ maxWidth: "100%" }}
                          >
                            <Avatar
                              src={(message.mine ? profile.avatarUrl : message.senderAvatarUrl) ?? undefined}
                              sx={{ width: 24, height: 24, bgcolor: "primary.main", fontSize: 12 }}
                            >
                              {message.senderName.slice(0, 1).toUpperCase()}
                            </Avatar>
                            <Box
                              sx={{
                                px: 1,
                                py: 0.7,
                                borderRadius: 1.2,
                                maxWidth: "96%",
                                bgcolor: message.mine ? "primary.main" : "action.hover",
                                color: message.mine ? "primary.contrastText" : "text.primary",
                              }}
                            >
                              <Typography variant="caption" sx={{ opacity: 0.8, display: "block" }}>
                                {message.senderName}
                              </Typography>
                              <Typography variant="body2">{message.message}</Typography>
                            </Box>
                          </Stack>
                        </Stack>
                      ))}
                    </Stack>
                  )}
                </Box>
                <Stack component="form" direction="row" spacing={0.8} onSubmit={handleSendChat}>
                  <TextField
                    size="small"
                    value={chatMessage}
                    onChange={(event) => setChatMessage(event.target.value)}
                    placeholder="Message"
                    disabled={chatUnavailable}
                    fullWidth
                  />
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={chatUnavailable || sendChatMutation.isPending || chatMessage.trim().length === 0}
                    startIcon={renderOptionalIcon(SendRoundedIcon)}
                  >
                    Send
                  </Button>
                </Stack>
              </Stack>
            </Card>
          </Stack>
        </GridLayout>
      </GridLayout>

      {actionError ? (
        <Alert severity="error" sx={{ mt: 1 }}>
          {getActionErrorMessage(actionError)}
        </Alert>
      ) : null}

      <Dialog open={gameOverDialogOpen && Boolean(derivedOutcome)} onClose={() => setGameOverDialogOpen(false)}>
        <DialogTitle>{derivedOutcome?.title ?? "Game Over"}</DialogTitle>
        <DialogContent>
          <Stack spacing={1}>
            <Typography color="text.secondary">{derivedOutcome?.subtitle}</Typography>
            <Typography variant="body2" color="text.secondary">
              Moves played: {totalMoves}
            </Typography>
            {gameDurationSeconds !== null ? (
              <Typography variant="body2" color="text.secondary">
                Duration: {Math.floor(gameDurationSeconds / 60)}m {gameDurationSeconds % 60}s
              </Typography>
            ) : null}
            {incomingRematchChallenge ? (
              <Alert severity="info" sx={{ mt: 1 }}>
                {incomingRematchFrom} requested a rematch ({formatTimeControl(incomingRematchChallenge.timeControl)} • {incomingRematchChallenge.isRated ? "Rated" : "Casual"}).
              </Alert>
            ) : null}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setGameOverDialogOpen(false)}>View Board</Button>
          {incomingRematchChallenge ? (
            <>
              <Button
                variant="contained"
                onClick={() => incomingRematchChallenge.id && acceptIncomingRematchMutation.mutate(incomingRematchChallenge.id)}
                disabled={!incomingRematchChallenge.id || rematchResolutionPending}
                startIcon={renderOptionalIcon(SportsEsportsRoundedIcon)}
              >
                {acceptIncomingRematchMutation.isPending ? "Starting..." : "Accept Rematch"}
              </Button>
              <Button
                variant="outlined"
                onClick={() => incomingRematchChallenge.id && declineIncomingRematchMutation.mutate(incomingRematchChallenge.id)}
                disabled={!incomingRematchChallenge.id || rematchResolutionPending}
              >
                {declineIncomingRematchMutation.isPending ? "Declining..." : "Decline Rematch"}
              </Button>
            </>
          ) : (
            <Button
              variant="contained"
              onClick={() => rematchMutation.mutate()}
              disabled={rematchMutation.isPending}
              startIcon={renderOptionalIcon(SportsEsportsRoundedIcon)}
            >
              {rematchMutation.isPending ? "Sending..." : "Request Rematch"}
            </Button>
          )}
          <Button
            variant="outlined"
            onClick={() => navigate("/home")}
          >
            Home
          </Button>
          <Button
            variant="outlined"
            onClick={() => navigate("/queue")}
            startIcon={renderOptionalIcon(SportsEsportsRoundedIcon)}
          >
            Play Again
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(pendingPromotion)} onClose={() => setPendingPromotion(null)}>
        <DialogTitle>Choose Promotion</DialogTitle>
        <DialogContent>
          <Stack direction="row" spacing={1}>
            {(["q", "r", "b", "n"] as const).map((piece) => (
              <Button
                key={piece}
                variant="outlined"
                onClick={() => {
                  if (!pendingPromotion) return;
                  const moved = tryMove(pendingPromotion.from, pendingPromotion.to, piece);
                  if (moved) {
                    setPendingPromotion(null);
                  }
                }}
              >
                {piece.toUpperCase()}
              </Button>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPendingPromotion(null)}>Cancel</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
