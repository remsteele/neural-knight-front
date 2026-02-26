import {
  Button,
  Card,
  CardContent,
  Checkbox,
  FormControlLabel,
  Stack,
  TextField,
} from "@mui/material";
import Grid from "@mui/material/Grid2";
import { FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { apiClient } from "../api/client";
import { AnimatedPage } from "../components/AnimatedPage";
import { JsonPanel } from "../components/JsonPanel";
import { PageHeader } from "../components/PageHeader";
import { getErrorMessage } from "../utils/error";

export function GamesPage() {
  const navigate = useNavigate();

  const [status, setStatus] = useState("");
  const [result, setResult] = useState("");
  const [limit, setLimit] = useState("20");
  const [offset, setOffset] = useState("0");

  const [opponentId, setOpponentId] = useState("");
  const [timeControl, setTimeControl] = useState("rapid-10|0");
  const [initialFen, setInitialFen] = useState("");
  const [openingName, setOpeningName] = useState("");
  const [isRated, setIsRated] = useState(true);

  const [gameId, setGameId] = useState("");

  const listGamesMutation = useMutation({
    mutationFn: () =>
      apiClient.listGames({
        status: status || undefined,
        result: result || undefined,
        limit: Number(limit),
        offset: Number(offset),
      }),
  });

  const createGameMutation = useMutation({
    mutationFn: () =>
      apiClient.createGame({
        opponent_id: opponentId,
        time_control: timeControl,
        initial_fen: initialFen || undefined,
        opening_name: openingName || undefined,
        is_rated: isRated,
      }),
  });

  const handleListGames = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    listGamesMutation.mutate();
  };

  const handleCreateGame = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    createGameMutation.mutate();
  };

  const openGameDetail = () => {
    if (!gameId.trim()) return;
    navigate(`/games/${encodeURIComponent(gameId.trim())}`);
  };

  return (
    <AnimatedPage>
      <PageHeader
        title="Games"
        description="List and create games, then drill into move/chat/action endpoints per game."
      />

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, lg: 4 }}>
          <Stack spacing={2.5}>
            <Card>
              <CardContent>
                <Stack component="form" spacing={2} onSubmit={handleListGames}>
                  <TextField
                    label="Status"
                    value={status}
                    onChange={(event) => setStatus(event.target.value)}
                    fullWidth
                  />
                  <TextField
                    label="Result"
                    value={result}
                    onChange={(event) => setResult(event.target.value)}
                    fullWidth
                  />
                  <TextField
                    label="Limit"
                    value={limit}
                    onChange={(event) => setLimit(event.target.value)}
                    type="number"
                    fullWidth
                  />
                  <TextField
                    label="Offset"
                    value={offset}
                    onChange={(event) => setOffset(event.target.value)}
                    type="number"
                    fullWidth
                  />
                  <Button type="submit" variant="contained" disabled={listGamesMutation.isPending}>
                    {listGamesMutation.isPending ? "Loading..." : "GET /api/v1/games"}
                  </Button>
                </Stack>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Stack component="form" spacing={2} onSubmit={handleCreateGame}>
                  <TextField
                    label="Opponent ID"
                    value={opponentId}
                    onChange={(event) => setOpponentId(event.target.value)}
                    required
                    fullWidth
                  />
                  <TextField
                    label="Time control"
                    value={timeControl}
                    onChange={(event) => setTimeControl(event.target.value)}
                    required
                    fullWidth
                  />
                  <TextField
                    label="Initial FEN"
                    value={initialFen}
                    onChange={(event) => setInitialFen(event.target.value)}
                    fullWidth
                  />
                  <TextField
                    label="Opening name"
                    value={openingName}
                    onChange={(event) => setOpeningName(event.target.value)}
                    fullWidth
                  />
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={isRated}
                        onChange={(event) => setIsRated(event.target.checked)}
                      />
                    }
                    label="Rated game"
                  />
                  <Button type="submit" variant="contained" disabled={createGameMutation.isPending}>
                    {createGameMutation.isPending
                      ? "Creating..."
                      : "POST /api/v1/games"}
                  </Button>
                </Stack>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Stack spacing={2}>
                  <TextField
                    label="Game ID"
                    value={gameId}
                    onChange={(event) => setGameId(event.target.value)}
                    fullWidth
                  />
                  <Button variant="outlined" onClick={openGameDetail} disabled={!gameId.trim()}>
                    Open Game Detail Workspace
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          </Stack>
        </Grid>

        <Grid size={{ xs: 12, lg: 8 }}>
          <Stack spacing={2.5}>
            <JsonPanel
              title="List Games Result"
              data={listGamesMutation.data}
              error={
                listGamesMutation.isError
                  ? getErrorMessage(listGamesMutation.error)
                  : null
              }
            />
            <JsonPanel
              title="Create Game Result"
              data={createGameMutation.data}
              error={
                createGameMutation.isError
                  ? getErrorMessage(createGameMutation.error)
                  : null
              }
            />
          </Stack>
        </Grid>
      </Grid>
    </AnimatedPage>
  );
}
