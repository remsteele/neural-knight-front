import {
  Button,
  Card,
  CardContent,
  Stack,
  TextField,
} from "@mui/material";
import Grid from "@mui/material/Grid2";
import { FormEvent, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { apiClient } from "../api/client";
import { AnimatedPage } from "../components/AnimatedPage";
import { JsonPanel } from "../components/JsonPanel";
import { PageHeader } from "../components/PageHeader";
import { getErrorMessage } from "../utils/error";

export function GameDetailPage() {
  const params = useParams();
  const navigate = useNavigate();

  const [gameIdInput, setGameIdInput] = useState(params.gameId ?? "");
  const gameId = useMemo(() => gameIdInput.trim(), [gameIdInput]);

  const [move, setMove] = useState("");
  const [finishResult, setFinishResult] = useState("draw");
  const [finalFen, setFinalFen] = useState("");
  const [pgn, setPgn] = useState("");

  const [chatLimit, setChatLimit] = useState("50");
  const [chatOffset, setChatOffset] = useState("0");
  const [chatMessage, setChatMessage] = useState("");

  const gameMutation = useMutation({
    mutationFn: () => apiClient.getGame(gameId),
  });

  const abortMutation = useMutation({
    mutationFn: () => apiClient.abortGame(gameId),
  });

  const finishMutation = useMutation({
    mutationFn: () =>
      apiClient.finishGame(gameId, {
        result: finishResult,
        final_fen: finalFen || undefined,
        pgn: pgn || undefined,
      }),
  });

  const movesMutation = useMutation({
    mutationFn: () => apiClient.listMoves(gameId),
  });

  const makeMoveMutation = useMutation({
    mutationFn: () => apiClient.makeMove(gameId, { move }),
  });

  const chatListMutation = useMutation({
    mutationFn: () =>
      apiClient.listChat(gameId, {
        limit: Number(chatLimit),
        offset: Number(chatOffset),
      }),
  });

  const chatPostMutation = useMutation({
    mutationFn: () => apiClient.sendChat(gameId, { message: chatMessage }),
  });

  const handleMoveSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    makeMoveMutation.mutate();
  };

  const handleFinishSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    finishMutation.mutate();
  };

  const handlePostChat = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    chatPostMutation.mutate();
  };

  const disableActions = !gameId;

  return (
    <AnimatedPage>
      <PageHeader
        title="Game Detail Workspace"
        description="All per-game operations: details, moves, chat, abort, finish."
        action={
          <Button variant="outlined" onClick={() => navigate("/games")}>
            Back to Games
          </Button>
        }
      />

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, lg: 4 }}>
          <Stack spacing={2.5}>
            <Card>
              <CardContent>
                <Stack spacing={2}>
                  <TextField
                    label="Game ID"
                    value={gameIdInput}
                    onChange={(event) => setGameIdInput(event.target.value)}
                    required
                    fullWidth
                  />
                  <Button
                    variant="contained"
                    onClick={() => gameMutation.mutate()}
                    disabled={gameMutation.isPending || disableActions}
                  >
                    {gameMutation.isPending
                      ? "Loading..."
                      : "GET /api/v1/games/{id}"}
                  </Button>
                  <Button
                    variant="outlined"
                    onClick={() => movesMutation.mutate()}
                    disabled={movesMutation.isPending || disableActions}
                  >
                    {movesMutation.isPending
                      ? "Loading..."
                      : "GET /api/v1/games/{id}/moves"}
                  </Button>
                  <Button
                    variant="outlined"
                    color="warning"
                    onClick={() => abortMutation.mutate()}
                    disabled={abortMutation.isPending || disableActions}
                  >
                    {abortMutation.isPending
                      ? "Aborting..."
                      : "POST /api/v1/games/{id}/abort"}
                  </Button>
                </Stack>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Stack component="form" spacing={2} onSubmit={handleMoveSubmit}>
                  <TextField
                    label="Move"
                    value={move}
                    onChange={(event) => setMove(event.target.value)}
                    required
                    fullWidth
                    placeholder="e2e4"
                  />
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={makeMoveMutation.isPending || disableActions}
                  >
                    {makeMoveMutation.isPending
                      ? "Submitting..."
                      : "POST /api/v1/games/{id}/moves"}
                  </Button>
                </Stack>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Stack component="form" spacing={2} onSubmit={handleFinishSubmit}>
                  <TextField
                    label="Result"
                    value={finishResult}
                    onChange={(event) => setFinishResult(event.target.value)}
                    required
                    fullWidth
                    placeholder="white_win | black_win | draw"
                  />
                  <TextField
                    label="Final FEN"
                    value={finalFen}
                    onChange={(event) => setFinalFen(event.target.value)}
                    fullWidth
                  />
                  <TextField
                    label="PGN"
                    value={pgn}
                    onChange={(event) => setPgn(event.target.value)}
                    multiline
                    minRows={3}
                    fullWidth
                  />
                  <Button
                    type="submit"
                    variant="outlined"
                    color="secondary"
                    disabled={finishMutation.isPending || disableActions}
                  >
                    {finishMutation.isPending
                      ? "Finishing..."
                      : "POST /api/v1/games/{id}/finish"}
                  </Button>
                </Stack>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Stack spacing={2}>
                  <TextField
                    label="Chat limit"
                    value={chatLimit}
                    onChange={(event) => setChatLimit(event.target.value)}
                    type="number"
                    fullWidth
                  />
                  <TextField
                    label="Chat offset"
                    value={chatOffset}
                    onChange={(event) => setChatOffset(event.target.value)}
                    type="number"
                    fullWidth
                  />
                  <Button
                    variant="outlined"
                    onClick={() => chatListMutation.mutate()}
                    disabled={chatListMutation.isPending || disableActions}
                  >
                    {chatListMutation.isPending
                      ? "Loading chat..."
                      : "GET /api/v1/games/{id}/chat"}
                  </Button>
                  <Stack component="form" spacing={1.5} onSubmit={handlePostChat}>
                    <TextField
                      label="Chat message"
                      value={chatMessage}
                      onChange={(event) => setChatMessage(event.target.value)}
                      required
                      multiline
                      minRows={2}
                      fullWidth
                    />
                    <Button
                      type="submit"
                      variant="contained"
                      disabled={chatPostMutation.isPending || disableActions}
                    >
                      {chatPostMutation.isPending
                        ? "Sending..."
                        : "POST /api/v1/games/{id}/chat"}
                    </Button>
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
          </Stack>
        </Grid>

        <Grid size={{ xs: 12, lg: 8 }}>
          <Stack spacing={2.5}>
            <JsonPanel
              title="Game Detail Result"
              data={gameMutation.data}
              error={gameMutation.isError ? getErrorMessage(gameMutation.error) : null}
            />
            <JsonPanel
              title="Move List Result"
              data={movesMutation.data}
              error={movesMutation.isError ? getErrorMessage(movesMutation.error) : null}
            />
            <JsonPanel
              title="Make Move Result"
              data={makeMoveMutation.data}
              error={
                makeMoveMutation.isError
                  ? getErrorMessage(makeMoveMutation.error)
                  : null
              }
            />
            <JsonPanel
              title="Abort Game Result"
              data={abortMutation.data}
              error={abortMutation.isError ? getErrorMessage(abortMutation.error) : null}
            />
            <JsonPanel
              title="Finish Game Result"
              data={finishMutation.data}
              error={finishMutation.isError ? getErrorMessage(finishMutation.error) : null}
            />
            <JsonPanel
              title="Chat List Result"
              data={chatListMutation.data}
              error={
                chatListMutation.isError
                  ? getErrorMessage(chatListMutation.error)
                  : null
              }
            />
            <JsonPanel
              title="Send Chat Result"
              data={chatPostMutation.data}
              error={
                chatPostMutation.isError
                  ? getErrorMessage(chatPostMutation.error)
                  : null
              }
            />
          </Stack>
        </Grid>
      </Grid>
    </AnimatedPage>
  );
}
