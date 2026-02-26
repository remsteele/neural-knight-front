import { useMemo, useState } from "react";
import {
  Avatar,
  Button,
  Card,
  CardContent,
  Chip,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import Grid from "@mui/material/Grid2";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import FlagRoundedIcon from "@mui/icons-material/FlagRounded";
import ChevronLeftRoundedIcon from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import { Link as RouterLink } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { AnimatedPage } from "../components/AnimatedPage";
import { PageHeader } from "../components/PageHeader";
import {
  extractGames,
  extractProfile,
  formatGameResultForViewer,
  formatTimeControl,
  getOpponent,
  getUserLabel,
} from "../chess/normalize";

const statusOptions = [
  { value: "all", label: "All Games" },
  { value: "active", label: "Active" },
  { value: "finished", label: "Finished" },
  { value: "aborted", label: "Aborted" },
];

const resultOptions = [
  { value: "all", label: "All Results" },
  { value: "white_win", label: "White Win" },
  { value: "black_win", label: "Black Win" },
  { value: "draw", label: "Draw" },
];

const HISTORY_PAGE_SIZE = 20;

function formatTimestamp(value: string | null) {
  if (!value) return "Unknown date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

export function GamesPage() {
  const { user } = useAuth();
  const [status, setStatus] = useState("all");
  const [result, setResult] = useState("all");
  const [offset, setOffset] = useState(0);

  const profile = useMemo(() => extractProfile(user), [user]);
  const myId = profile.id;

  const gamesQuery = useQuery({
    queryKey: ["history", status, result, HISTORY_PAGE_SIZE, offset],
    queryFn: () =>
      apiClient.listGames({
        status: status === "all" ? undefined : status,
        result: result === "all" ? undefined : result,
        limit: HISTORY_PAGE_SIZE,
        offset,
      }),
    placeholderData: (previous) => previous,
  });

  const games = useMemo(() => extractGames(gamesQuery.data), [gamesQuery.data]);

  return (
    <AnimatedPage>
      <PageHeader
        title="Game History"
        description="Review completed matches and jump back into active games."
      />

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, lg: 4 }}>
          <Card>
            <CardContent>
              <Stack spacing={2}>
                <TextField
                  select
                  label="Status"
                  value={status}
                  onChange={(event) => {
                    setStatus(event.target.value);
                    setOffset(0);
                  }}
                  fullWidth
                >
                  {statusOptions.map((option) => (
                    <MenuItem key={option.value} value={option.value}>
                      {option.label}
                    </MenuItem>
                  ))}
                </TextField>

                <TextField
                  select
                  label="Result"
                  value={result}
                  onChange={(event) => {
                    setResult(event.target.value);
                    setOffset(0);
                  }}
                  fullWidth
                >
                  {resultOptions.map((option) => (
                    <MenuItem key={option.value} value={option.value}>
                      {option.label}
                    </MenuItem>
                  ))}
                </TextField>

                <Button
                  component={RouterLink}
                  to="/queue"
                  variant="contained"
                  startIcon={<FlagRoundedIcon />}
                >
                  New Match
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 8 }}>
          <Stack spacing={2}>
            {games.length === 0 ? (
              <Card>
                <CardContent>
                  <Typography color="text.secondary">
                    No games match this filter yet.
                  </Typography>
                </CardContent>
              </Card>
            ) : (
              games.map((game) => {
                const opponent = getOpponent(game, myId);
                const resultLabel = formatGameResultForViewer(game, myId);
                const isActive = game.status === "active";

                return (
                  <Card key={game.id}>
                    <CardContent>
                      <Stack spacing={1.3}>
                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                          <Stack direction="row" spacing={1} alignItems="center" minWidth={0}>
                            <Avatar src={opponent.avatarUrl ?? undefined} sx={{ width: 30, height: 30, bgcolor: "primary.main" }}>
                              {getUserLabel(opponent).slice(0, 1).toUpperCase()}
                            </Avatar>
                            <Typography variant="h6" noWrap>
                              vs {getUserLabel(opponent)}
                            </Typography>
                          </Stack>
                          <Chip
                            label={resultLabel}
                            color={isActive ? "warning" : "default"}
                            size="small"
                          />
                        </Stack>

                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                          <Chip label={formatTimeControl(game.timeControl)} size="small" />
                          <Chip label={game.isRated ? "Rated" : "Casual"} size="small" />
                          <Chip label={game.status} size="small" />
                        </Stack>

                        <Typography variant="body2" color="text.secondary">
                          Updated: {formatTimestamp(game.updatedAt ?? game.createdAt)}
                        </Typography>

                        <Stack direction="row" spacing={1}>
                          <Button
                            component={RouterLink}
                            to={`/play/${encodeURIComponent(game.id)}`}
                            variant={isActive ? "contained" : "outlined"}
                            size="small"
                            startIcon={<PlayArrowRoundedIcon />}
                          >
                            {isActive ? "Continue Game" : "Review Board"}
                          </Button>
                        </Stack>
                      </Stack>
                    </CardContent>
                  </Card>
                );
              })
            )}
            <Stack direction="row" justifyContent="center" spacing={1}>
              <IconButton
                aria-label="Previous page"
                disabled={offset === 0}
                onClick={() =>
                  setOffset((current) => Math.max(0, current - HISTORY_PAGE_SIZE))
                }
              >
                <ChevronLeftRoundedIcon />
              </IconButton>
              <IconButton
                aria-label="Next page"
                onClick={() => setOffset((current) => current + HISTORY_PAGE_SIZE)}
                disabled={games.length < HISTORY_PAGE_SIZE}
              >
                <ChevronRightRoundedIcon />
              </IconButton>
            </Stack>
          </Stack>
        </Grid>
      </Grid>
    </AnimatedPage>
  );
}
