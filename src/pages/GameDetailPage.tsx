import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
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
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import FlagRoundedIcon from "@mui/icons-material/FlagRounded";
import { Link as RouterLink, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { AnimatedPage } from "../components/AnimatedPage";
import { ChessBoard } from "../components/ChessBoard";
import { PageHeader } from "../components/PageHeader";
import { BoardSquare, pieceMapFromFen, START_FEN } from "../chess/board";
import {
  extractChatMessages,
  extractGame,
  extractLastMove,
  extractMoves,
  extractProfile,
  formatGameResultForViewer,
  formatTimeControl,
  getPlayerSide,
  getUserLabel,
} from "../chess/normalize";
import { getErrorMessage } from "../utils/error";

interface PendingPromotion {
  from: BoardSquare;
  to: BoardSquare;
}

function moveColorForSide(side: "white" | "black" | null) {
  if (side === "white") return "w";
  if (side === "black") return "b";
  return null;
}

export function GameDetailPage() {
  const params = useParams();
  const gameId = params.gameId ?? "";
  const queryClient = useQueryClient();
  const { fetchMe, user } = useAuth();

  const [selectedSquare, setSelectedSquare] = useState<BoardSquare | null>(null);
  const [manualMove, setManualMove] = useState("");
  const [chatMessage, setChatMessage] = useState("");
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);

  const meQuery = useQuery({
    queryKey: ["play", "me"],
    queryFn: fetchMe,
  });

  const gameQuery = useQuery({
    queryKey: ["play", "game", gameId],
    queryFn: () => apiClient.getGame(gameId),
    enabled: Boolean(gameId),
    refetchInterval: (query) => {
      const game = extractGame(query.state.data);
      return game?.status === "active" ? 2500 : false;
    },
  });

  const movesQuery = useQuery({
    queryKey: ["play", "moves", gameId],
    queryFn: () => apiClient.listMoves(gameId),
    enabled: Boolean(gameId),
    refetchInterval: 2500,
  });

  const chatQuery = useQuery({
    queryKey: ["play", "chat", gameId],
    queryFn: () => apiClient.listChat(gameId, { limit: 60, offset: 0 }),
    enabled: Boolean(gameId),
    refetchInterval: 3500,
  });

  const moveMutation = useMutation({
    mutationFn: (move: string) => apiClient.makeMove(gameId, { move }),
    onSuccess: () => {
      setSelectedSquare(null);
      setManualMove("");
      queryClient.invalidateQueries({ queryKey: ["play", "game", gameId] });
      queryClient.invalidateQueries({ queryKey: ["play", "moves", gameId] });
      queryClient.invalidateQueries({ queryKey: ["history"] });
      queryClient.invalidateQueries({ queryKey: ["home"] });
    },
  });

  const finishMutation = useMutation({
    mutationFn: (result: "white_win" | "black_win" | "draw") =>
      apiClient.finishGame(gameId, {
        result,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["play", "game", gameId] });
      queryClient.invalidateQueries({ queryKey: ["history"] });
      queryClient.invalidateQueries({ queryKey: ["home"] });
    },
  });

  const abortMutation = useMutation({
    mutationFn: () => apiClient.abortGame(gameId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["play", "game", gameId] });
      queryClient.invalidateQueries({ queryKey: ["history"] });
      queryClient.invalidateQueries({ queryKey: ["home"] });
    },
  });

  const sendChatMutation = useMutation({
    mutationFn: (message: string) => apiClient.sendChat(gameId, { message }),
    onSuccess: () => {
      setChatMessage("");
      queryClient.invalidateQueries({ queryKey: ["play", "chat", gameId] });
    },
  });

  const profile = useMemo(
    () => extractProfile(meQuery.data ?? user),
    [meQuery.data, user],
  );
  const game = useMemo(() => extractGame(gameQuery.data), [gameQuery.data]);
  const moves = useMemo(() => extractMoves(movesQuery.data), [movesQuery.data]);
  const lastMove = useMemo(() => extractLastMove(moves), [moves]);

  const boardFen = useMemo(() => {
    const latestMoveFen = moves[moves.length - 1]?.fen;
    return latestMoveFen ?? game?.fen ?? START_FEN;
  }, [game?.fen, moves]);

  const pieceMap = useMemo(() => pieceMapFromFen(boardFen), [boardFen]);
  const chatMessages = useMemo(
    () => extractChatMessages(chatQuery.data, profile.id),
    [chatQuery.data, profile.id],
  );

  const side = useMemo(() => (game ? getPlayerSide(game, profile.id) : null), [game, profile.id]);
  const myTurnColor = moveColorForSide(side);
  const isMyTurn = myTurnColor ? game?.turn === myTurnColor : true;
  const isGameActive = game?.status === "active";
  const canMove = Boolean(game && isGameActive && isMyTurn);
  const orientation = side === "black" ? "black" : "white";

  useEffect(() => {
    if (!game?.id) return;
    localStorage.setItem("neural_knight_active_game", game.id);
  }, [game?.id]);

  const moveRows = useMemo(() => {
    const rows: Array<{ moveNumber: number; white: string; black: string }> = [];
    for (let index = 0; index < moves.length; index += 2) {
      rows.push({
        moveNumber: Math.floor(index / 2) + 1,
        white: moves[index]?.notation ?? "",
        black: moves[index + 1]?.notation ?? "",
      });
    }
    return rows;
  }, [moves]);

  const submitMove = (move: string) => {
    const trimmed = move.trim().toLowerCase();
    if (!trimmed || !gameId) return;
    moveMutation.mutate(trimmed);
  };

  const handleBoardClick = (square: BoardSquare) => {
    if (!game || !canMove) return;

    const clickedPiece = pieceMap.get(square);

    if (!selectedSquare) {
      if (!clickedPiece) return;

      if (side) {
        const expectedColor = side === "white" ? "w" : "b";
        if (clickedPiece.color !== expectedColor) return;
      }

      setSelectedSquare(square);
      return;
    }

    if (selectedSquare === square) {
      setSelectedSquare(null);
      return;
    }

    const sourcePiece = pieceMap.get(selectedSquare);
    if (!sourcePiece) {
      setSelectedSquare(null);
      return;
    }

    if (clickedPiece && clickedPiece.color === sourcePiece.color) {
      setSelectedSquare(square);
      return;
    }

    const rank = square[1];
    const promotionRequired =
      sourcePiece.role === "p" &&
      ((sourcePiece.color === "w" && rank === "8") ||
        (sourcePiece.color === "b" && rank === "1"));

    if (promotionRequired) {
      setPendingPromotion({ from: selectedSquare, to: square });
      return;
    }

    submitMove(`${selectedSquare}${square}`);
  };

  const handleManualMove = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitMove(manualMove);
  };

  const handleSendChat = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = chatMessage.trim();
    if (!message) return;
    sendChatMutation.mutate(message);
  };

  const handleResign = () => {
    if (!game) return;
    const result =
      side === "white"
        ? "black_win"
        : side === "black"
          ? "white_win"
          : game.turn === "w"
            ? "black_win"
            : "white_win";
    finishMutation.mutate(result);
  };

  const handleDraw = () => {
    finishMutation.mutate("draw");
  };

  const isLoading = gameQuery.isLoading || movesQuery.isLoading;
  const opponentLabel =
    game && side
      ? side === "white"
        ? getUserLabel(game.black)
        : getUserLabel(game.white)
      : game
        ? `${getUserLabel(game.white)} vs ${getUserLabel(game.black)}`
        : "Opponent";

  return (
    <AnimatedPage>
      <PageHeader
        title={game ? `Game vs ${opponentLabel}` : "Live Game"}
        description="Play on the board directly. Moves and game state sync automatically through the API."
        action={
          <Stack direction="row" spacing={1}>
            <Button component={RouterLink} to="/history" variant="outlined">
              History
            </Button>
            <Button component={RouterLink} to="/queue" variant="contained" startIcon={<FlagRoundedIcon />}>
              Queue
            </Button>
          </Stack>
        }
      />

      {gameQuery.isError ? (
        <Alert severity="error" sx={{ mb: 2.5 }}>
          {getErrorMessage(gameQuery.error)}
        </Alert>
      ) : null}

      {!gameId ? (
        <Alert severity="warning">No game ID provided.</Alert>
      ) : (
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12, xl: 8 }}>
            <Card>
              <CardContent>
                <Stack spacing={2}>
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    <Chip label={game ? formatTimeControl(game.timeControl) : "Loading"} />
                    {game ? <Chip label={game.isRated ? "Rated" : "Casual"} /> : null}
                    {game ? <Chip label={game.status} color={isGameActive ? "success" : "default"} /> : null}
                    {game ? <Chip label={formatGameResultForViewer(game, profile.id)} /> : null}
                    {isGameActive ? (
                      <Chip
                        label={isMyTurn ? "Your turn" : "Opponent turn"}
                        color={isMyTurn ? "primary" : "default"}
                      />
                    ) : null}
                  </Stack>

                  {isLoading ? (
                    <Typography color="text.secondary">Loading board...</Typography>
                  ) : (
                    <ChessBoard
                      fen={boardFen}
                      orientation={orientation}
                      selectedSquare={selectedSquare}
                      highlightedSquares={selectedSquare ? [selectedSquare] : []}
                      lastMove={lastMove}
                      disabled={!canMove || moveMutation.isPending}
                      onSquareClick={handleBoardClick}
                    />
                  )}

                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1.2}>
                    <Button
                      variant="outlined"
                      disabled={!isGameActive || abortMutation.isPending}
                      onClick={() => abortMutation.mutate()}
                    >
                      Abort Game
                    </Button>
                    <Button
                      variant="outlined"
                      color="warning"
                      disabled={!isGameActive || finishMutation.isPending}
                      onClick={handleResign}
                    >
                      Resign
                    </Button>
                    <Button
                      variant="outlined"
                      color="secondary"
                      disabled={!isGameActive || finishMutation.isPending}
                      onClick={handleDraw}
                    >
                      Claim Draw
                    </Button>
                  </Stack>

                  {moveMutation.isError ? (
                    <Alert severity="error">{getErrorMessage(moveMutation.error)}</Alert>
                  ) : null}
                  {finishMutation.isError ? (
                    <Alert severity="error">{getErrorMessage(finishMutation.error)}</Alert>
                  ) : null}
                  {abortMutation.isError ? (
                    <Alert severity="error">{getErrorMessage(abortMutation.error)}</Alert>
                  ) : null}
                </Stack>
              </CardContent>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, xl: 4 }}>
            <Stack spacing={2.5}>
              <Card>
                <CardContent>
                  <Stack spacing={1.5}>
                    <Typography variant="h6">Move Input</Typography>
                    <Typography color="text.secondary">
                      Click source square then destination, or enter SAN/UCI manually.
                    </Typography>
                    <Stack component="form" direction="row" spacing={1} onSubmit={handleManualMove}>
                      <TextField
                        size="small"
                        value={manualMove}
                        onChange={(event) => setManualMove(event.target.value)}
                        placeholder="e2e4 or Nf3"
                        fullWidth
                      />
                      <Button
                        type="submit"
                        variant="contained"
                        disabled={!canMove || moveMutation.isPending}
                        startIcon={<PlayArrowRoundedIcon />}
                      >
                        Play
                      </Button>
                    </Stack>
                  </Stack>
                </CardContent>
              </Card>

              <Card>
                <CardContent>
                  <Stack spacing={1.5}>
                    <Typography variant="h6">Move List</Typography>
                    {moveRows.length === 0 ? (
                      <Typography color="text.secondary">No moves yet.</Typography>
                    ) : (
                      <Box
                        sx={{
                          maxHeight: 220,
                          overflowY: "auto",
                          border: "1px solid",
                          borderColor: "divider",
                          borderRadius: 2,
                        }}
                      >
                        {moveRows.map((row) => (
                          <Stack
                            key={row.moveNumber}
                            direction="row"
                            spacing={1}
                            sx={{
                              px: 1.2,
                              py: 0.7,
                              borderBottom: "1px solid",
                              borderColor: "divider",
                              "&:last-of-type": { borderBottom: "none" },
                            }}
                          >
                            <Typography width={34} color="text.secondary">
                              {row.moveNumber}.
                            </Typography>
                            <Typography width={60}>{row.white || "-"}</Typography>
                            <Typography width={60} color="text.secondary">
                              {row.black || ""}
                            </Typography>
                          </Stack>
                        ))}
                      </Box>
                    )}
                  </Stack>
                </CardContent>
              </Card>

              <Card>
                <CardContent>
                  <Stack spacing={1.4}>
                    <Typography variant="h6">Game Chat</Typography>
                    <Box
                      sx={{
                        maxHeight: 180,
                        overflowY: "auto",
                        border: "1px solid",
                        borderColor: "divider",
                        borderRadius: 2,
                        p: 1,
                      }}
                    >
                      {chatMessages.length === 0 ? (
                        <Typography color="text.secondary" variant="body2">
                          No messages yet.
                        </Typography>
                      ) : (
                        <Stack spacing={0.8}>
                          {chatMessages.map((message) => (
                            <Stack key={message.id} alignItems={message.mine ? "flex-end" : "flex-start"}>
                              <Box
                                sx={{
                                  px: 1.2,
                                  py: 0.8,
                                  borderRadius: 1.5,
                                  maxWidth: "95%",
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
                          ))}
                        </Stack>
                      )}
                    </Box>
                    <Stack component="form" direction="row" spacing={1} onSubmit={handleSendChat}>
                      <TextField
                        size="small"
                        value={chatMessage}
                        onChange={(event) => setChatMessage(event.target.value)}
                        placeholder="Type a message..."
                        fullWidth
                      />
                      <Button
                        type="submit"
                        variant="contained"
                        disabled={sendChatMutation.isPending || chatMessage.trim().length === 0}
                        startIcon={<SendRoundedIcon />}
                      >
                        Send
                      </Button>
                    </Stack>
                    {sendChatMutation.isError ? (
                      <Alert severity="error">{getErrorMessage(sendChatMutation.error)}</Alert>
                    ) : null}
                  </Stack>
                </CardContent>
              </Card>
            </Stack>
          </Grid>
        </Grid>
      )}

      <Dialog open={Boolean(pendingPromotion)} onClose={() => setPendingPromotion(null)}>
        <DialogTitle>Choose Promotion Piece</DialogTitle>
        <DialogContent>
          <Stack direction="row" spacing={1.2} mt={1}>
            {["q", "r", "b", "n"].map((piece) => (
              <Button
                key={piece}
                variant="outlined"
                onClick={() => {
                  if (!pendingPromotion) return;
                  submitMove(`${pendingPromotion.from}${pendingPromotion.to}${piece}`);
                  setPendingPromotion(null);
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
    </AnimatedPage>
  );
}
