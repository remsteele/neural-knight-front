import { useMemo } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Stack,
  Typography,
} from "@mui/material";
import Grid from "@mui/material/Grid2";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";
import PersonRoundedIcon from "@mui/icons-material/PersonRounded";
import FlagRoundedIcon from "@mui/icons-material/FlagRounded";
import { Link as RouterLink } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { AnimatedPage } from "../components/AnimatedPage";
import { PageHeader } from "../components/PageHeader";
import {
  extractGames,
  extractProfile,
  extractQueueSnapshot,
  formatGameResultForViewer,
  formatTimeControl,
  getOpponent,
  getUserLabel,
} from "../chess/normalize";

function metric(value: number | null | undefined) {
  if (typeof value !== "number" || Number.isNaN(value)) return "--";
  return Math.round(value).toString();
}

export function DashboardPage() {
  const { fetchMe } = useAuth();

  const meQuery = useQuery({
    queryKey: ["home", "me"],
    queryFn: fetchMe,
  });

  const queueQuery = useQuery({
    queryKey: ["home", "queue-status"],
    queryFn: () => apiClient.queueStatus(),
    refetchInterval: 6000,
  });

  const currentGameQuery = useQuery({
    queryKey: ["home", "games", "current"],
    queryFn: () => apiClient.listGames({ status: "active", limit: 1, offset: 0 }),
    refetchInterval: 5000,
  });

  const recentGamesQuery = useQuery({
    queryKey: ["home", "games", "recent"],
    queryFn: () => apiClient.listGames({ status: "finished", limit: 6, offset: 0 }),
  });

  const profile = useMemo(() => extractProfile(meQuery.data), [meQuery.data]);
  const myId = profile.id;

  const queueState = useMemo(() => extractQueueSnapshot(queueQuery.data), [queueQuery.data]);
  const currentGames = useMemo(() => extractGames(currentGameQuery.data), [currentGameQuery.data]);
  const recentGames = useMemo(() => extractGames(recentGamesQuery.data), [recentGamesQuery.data]);
  const currentGame = currentGames[0] ?? null;
  const isCurrentGameActive = currentGame?.status === "active";
  const currentOpponent = currentGame ? getOpponent(currentGame, myId) : null;

  return (
    <AnimatedPage>
      <PageHeader
        title="Welcome Back"
        description="Your current queue, active matches, and recent performance in one place."
        action={
          <Button
            component={RouterLink}
            to="/queue"
            variant="contained"
            startIcon={<FlagRoundedIcon />}
          >
            Find a Match
          </Button>
        }
      />

      <Grid container spacing={2.5} mb={2.5}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card>
            <CardContent>
              <Stack spacing={1}>
                <Typography variant="subtitle2" color="text.secondary">
                  Rating
                </Typography>
                <Typography variant="h4">{metric(profile.rating)}</Typography>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Avatar src={profile.avatarUrl ?? undefined} sx={{ width: 28, height: 28, bgcolor: "primary.main" }}>
                    {getUserLabel(profile).slice(0, 1).toUpperCase()}
                  </Avatar>
                  <Typography color="text.secondary">{getUserLabel(profile)}</Typography>
                </Stack>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Card>
            <CardContent>
              <Stack spacing={1}>
                <Typography variant="subtitle2" color="text.secondary">
                  Queue
                </Typography>
                <Typography variant="h5">{queueState.label}</Typography>
                <Typography color="text.secondary">
                  {queueState.timeControl ? formatTimeControl(queueState.timeControl) : "Not searching"}
                </Typography>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Card>
            <CardContent>
              <Stack spacing={1}>
                <Typography variant="subtitle2" color="text.secondary">
                  Current Game
                </Typography>
                <Typography variant="h4">
                  {currentGame
                    ? isCurrentGameActive
                      ? "Live"
                      : "Done"
                    : "--"}
                </Typography>
                <Typography color="text.secondary">
                  {currentGame
                    ? isCurrentGameActive
                      ? "Game in progress"
                      : "No active game"
                    : "No active game"}
                </Typography>
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {queueState.matchedGameId ? (
        <Alert
          sx={{ mb: 2.5 }}
          action={
            <Button
              component={RouterLink}
              to={`/play/${encodeURIComponent(queueState.matchedGameId)}`}
              color="inherit"
              size="small"
            >
              Open Match
            </Button>
          }
        >
          Match found. Your game is ready.
        </Alert>
      ) : null}

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card>
            <CardContent>
              <Stack spacing={2}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography variant="h6">Current Game</Typography>
                  {currentGame ? (
                    <Button
                      component={RouterLink}
                      to={`/play/${encodeURIComponent(currentGame.id)}`}
                      size="small"
                      variant={isCurrentGameActive ? "contained" : "outlined"}
                      startIcon={<PlayArrowRoundedIcon />}
                    >
                      {isCurrentGameActive ? "Continue" : "Review"}
                    </Button>
                  ) : null}
                </Stack>
                {currentGame ? (
                  <Stack spacing={1}>
                    {currentOpponent ? (
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Avatar
                          src={currentOpponent.avatarUrl ?? undefined}
                          sx={{ width: 28, height: 28, bgcolor: "primary.main" }}
                        >
                          {getUserLabel(currentOpponent).slice(0, 1).toUpperCase()}
                        </Avatar>
                        <Typography>vs {getUserLabel(currentOpponent)}</Typography>
                      </Stack>
                    ) : null}
                    <Typography color="text.secondary">
                      {formatTimeControl(currentGame.timeControl)}
                    </Typography>
                    <Stack direction="row" spacing={1}>
                      <Chip
                        label={currentGame.isRated ? "Rated" : "Casual"}
                        size="small"
                        color={currentGame.isRated ? "primary" : "default"}
                      />
                      <Chip label={currentGame.status} size="small" />
                    </Stack>
                  </Stack>
                ) : (
                  <Typography color="text.secondary">
                    You have not played a game yet. Join queue to start one.
                  </Typography>
                )}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 6 }}>
          <Card>
            <CardContent>
              <Stack spacing={1.5}>
                <Typography variant="h6">Recent Results</Typography>
                {recentGames.length === 0 ? (
                  <Typography color="text.secondary">
                    Your completed games will appear here.
                  </Typography>
                ) : (
                  recentGames.slice(0, 4).map((game) => {
                    const opponent = getOpponent(game, myId);

                    return (
                      <Stack
                        key={game.id}
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                        sx={{
                          p: 1.2,
                          borderRadius: 2,
                          border: "1px solid",
                          borderColor: "divider",
                        }}
                      >
                        <Box>
                          <Stack direction="row" spacing={1} alignItems="center">
                            <Avatar
                              src={opponent.avatarUrl ?? undefined}
                              sx={{ width: 24, height: 24, bgcolor: "primary.main" }}
                            >
                              {getUserLabel(opponent).slice(0, 1).toUpperCase()}
                            </Avatar>
                            <Typography variant="body2" fontWeight={600}>
                              vs {getUserLabel(opponent)}
                            </Typography>
                          </Stack>
                          <Typography variant="caption" color="text.secondary">
                            {formatTimeControl(game.timeControl)}
                          </Typography>
                        </Box>
                        <Chip label={formatGameResultForViewer(game, myId)} size="small" />
                      </Stack>
                    );
                  })
                )}

                <Stack direction="row" spacing={1}>
                  <Button
                    component={RouterLink}
                    to="/history"
                    size="small"
                    startIcon={<HistoryRoundedIcon />}
                  >
                    Full History
                  </Button>
                  <Button
                    component={RouterLink}
                    to="/profile"
                    size="small"
                    startIcon={<PersonRoundedIcon />}
                  >
                    Edit Profile
                  </Button>
                </Stack>
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </AnimatedPage>
  );
}
