import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import Grid from "@mui/material/Grid2";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import ExitToAppRoundedIcon from "@mui/icons-material/ExitToAppRounded";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { AnimatedPage } from "../components/AnimatedPage";
import { PageHeader } from "../components/PageHeader";
import {
  extractGame,
  extractGames,
  extractProfile,
  extractQueueSnapshot,
  formatTimeControl,
  getOpponent,
  getUserLabel,
  normalizeTimeControlForRequest,
} from "../chess/normalize";
import { getErrorMessage } from "../utils/error";

const ratingOptions = [
  { value: "similar_rating", label: "Similar Rating" },
  { value: "doesnt_matter", label: "Doesn't Matter" },
  { value: "no_rating", label: "Ignore Rating" },
];

const timeControlOptions = [
  { value: "bullet_1_0", label: "Bullet 1+0" },
  { value: "blitz_3_2", label: "Blitz 3+2" },
  { value: "blitz_5_0", label: "Blitz 5+0" },
  { value: "rapid_10_0", label: "Rapid 10+0" },
  { value: "rapid_15_10", label: "Rapid 15+10" },
];

export function QueuePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const wasQueuedRef = useRef(false);

  const [ratingPreference, setRatingPreference] = useState("similar_rating");
  const [timeControl, setTimeControl] = useState("blitz_5_0");

  const queueStatusQuery = useQuery({
    queryKey: ["queue", "status"],
    queryFn: () => apiClient.queueStatus(),
    refetchInterval: (query) => {
      const state = extractQueueSnapshot(query.state.data);
      return state.inQueue ? 1200 : 4000;
    },
    refetchIntervalInBackground: true,
    staleTime: 0,
  });

  const currentGameQuery = useQuery({
    queryKey: ["queue", "current-game"],
    queryFn: () => apiClient.listGames({ status: "active", limit: 1, offset: 0 }),
    refetchInterval: () => (wasQueuedRef.current ? 1200 : 7000),
    refetchIntervalInBackground: true,
    staleTime: 0,
  });

  const joinMutation = useMutation({
    mutationFn: () =>
      apiClient.queueJoin({
        rating_preference: ratingPreference,
        time_control: normalizeTimeControlForRequest(timeControl) ?? timeControl,
      }),
    onMutate: () => {
      leaveMutation.reset();
    },
    onSuccess: (payload) => {
      const queueSnapshot = extractQueueSnapshot(payload);
      const payloadRecord = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : null;
      const gameFromJoin = extractGame(payloadRecord?.game);
      const gameId = queueSnapshot.matchedGameId ?? gameFromJoin?.id ?? null;
      if (queueSnapshot.inQueue) {
        wasQueuedRef.current = true;
      }

      queryClient.invalidateQueries({ queryKey: ["queue"] });
      queryClient.invalidateQueries({ queryKey: ["home"] });
      void queueStatusQuery.refetch();
      void currentGameQuery.refetch();

      if (gameId) {
        navigate(`/play/${encodeURIComponent(gameId)}`);
      }
    },
  });

  const leaveMutation = useMutation({
    mutationFn: () => apiClient.queueLeave(),
    onSuccess: () => {
      wasQueuedRef.current = false;
      joinMutation.reset();
      queryClient.invalidateQueries({ queryKey: ["queue"] });
      queryClient.invalidateQueries({ queryKey: ["home"] });
    },
  });

  const queueState = useMemo(() => {
    const latest = queueStatusQuery.data ?? joinMutation.data;
    return extractQueueSnapshot(latest);
  }, [joinMutation.data, queueStatusQuery.data]);

  const profile = useMemo(() => extractProfile(user), [user]);
  const myId = profile.id;
  const currentGames = useMemo(() => extractGames(currentGameQuery.data), [currentGameQuery.data]);
  const currentGame = currentGames[0] ?? null;
  const isCurrentGameActive = currentGame?.status === "active";
  const currentOpponent = currentGame ? getOpponent(currentGame, myId) : null;

  useEffect(() => {
    if (!queueState.inQueue) return;
    wasQueuedRef.current = true;
  }, [queueState.inQueue]);

  useEffect(() => {
    if (!queueState.matchedGameId) return;
    wasQueuedRef.current = false;
    navigate(`/play/${encodeURIComponent(queueState.matchedGameId)}`);
  }, [navigate, queueState.matchedGameId]);

  useEffect(() => {
    if (queueState.matchedGameId || !wasQueuedRef.current) return;
    if (!isCurrentGameActive || !currentGame?.id) return;
    wasQueuedRef.current = false;
    navigate(`/play/${encodeURIComponent(currentGame.id)}`);
  }, [currentGame?.id, isCurrentGameActive, navigate, queueState.matchedGameId]);

  const isBusy = joinMutation.isPending || leaveMutation.isPending;

  return (
    <AnimatedPage>
      <PageHeader
        title="Match Queue"
        description="Pick your preferences and get paired automatically. No API controls exposed."
      />

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, lg: 5 }}>
          <Card>
            <CardContent>
              <Stack spacing={2.2}>
                <TextField
                  select
                  label="Rating Preference"
                  value={ratingPreference}
                  onChange={(event) => setRatingPreference(event.target.value)}
                  fullWidth
                >
                  {ratingOptions.map((option) => (
                    <MenuItem key={option.value} value={option.value}>
                      {option.label}
                    </MenuItem>
                  ))}
                </TextField>

                <TextField
                  select
                  label="Time Control"
                  value={timeControl}
                  onChange={(event) => setTimeControl(event.target.value)}
                  fullWidth
                >
                  {timeControlOptions.map((option) => (
                    <MenuItem key={option.value} value={option.value}>
                      {option.label}
                    </MenuItem>
                  ))}
                </TextField>

                <Button
                  variant="contained"
                  size="large"
                  onClick={() => joinMutation.mutate()}
                  disabled={isBusy || queueState.inQueue || isCurrentGameActive}
                  startIcon={<SearchRoundedIcon />}
                >
                  {joinMutation.isPending ? "Joining Queue..." : "Join Queue"}
                </Button>

                <Button
                  variant="outlined"
                  color="warning"
                  onClick={() => leaveMutation.mutate()}
                  disabled={isBusy || !queueState.inQueue}
                  startIcon={<ExitToAppRoundedIcon />}
                >
                  {leaveMutation.isPending ? "Leaving..." : "Leave Queue"}
                </Button>

                {joinMutation.isError ? (
                  <Alert severity="error">{getErrorMessage(joinMutation.error)}</Alert>
                ) : null}
                {leaveMutation.isError ? (
                  <Alert severity="error">{getErrorMessage(leaveMutation.error)}</Alert>
                ) : null}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 7 }}>
          <Stack spacing={2.5}>
            <Card>
              <CardContent>
                <Stack spacing={1.5}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography variant="h6">Queue Status</Typography>
                    <Chip
                      label={queueState.label}
                      color={queueState.inQueue ? "secondary" : "default"}
                      icon={queueState.inQueue ? <CircularProgress size={16} /> : undefined}
                    />
                  </Stack>
                  <Typography color="text.secondary">
                    {queueState.inQueue
                      ? `Searching in ${formatTimeControl(queueState.timeControl)}`
                      : "You are currently not searching for a game."}
                  </Typography>
                  {queueState.joinedAt ? (
                    <Typography variant="caption" color="text.secondary">
                      Joined at {new Date(queueState.joinedAt).toLocaleTimeString()}
                    </Typography>
                  ) : null}
                </Stack>
              </CardContent>
            </Card>

            {isCurrentGameActive ? (
              <Alert severity="info">
                You already have an active game. Continue it before joining a new queue.
              </Alert>
            ) : null}

            {queueState.matchedGameId ? (
              <Alert
                severity="success"
                action={
                  <Button
                    component={RouterLink}
                    to={`/play/${encodeURIComponent(queueState.matchedGameId)}`}
                    size="small"
                    color="inherit"
                    startIcon={<PlayArrowRoundedIcon />}
                  >
                    Open Game
                  </Button>
                }
              >
                Match found. Enter your board now.
              </Alert>
            ) : null}

            <Card>
              <CardContent>
                <Stack spacing={1.5}>
                  <Typography variant="h6">Current Game</Typography>
                  {currentGame ? (
                    <Box
                      sx={{
                        p: 1.5,
                        border: "1px solid",
                        borderColor: "divider",
                        borderRadius: 2,
                      }}
                    >
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Box>
                          {currentOpponent ? (
                            <Stack direction="row" spacing={1} alignItems="center" mb={0.2}>
                              <Avatar
                                src={currentOpponent.avatarUrl ?? undefined}
                                sx={{ width: 28, height: 28, bgcolor: "primary.main" }}
                              >
                                {getUserLabel(currentOpponent).slice(0, 1).toUpperCase()}
                              </Avatar>
                              <Typography fontWeight={600}>
                                vs {getUserLabel(currentOpponent)}
                              </Typography>
                            </Stack>
                          ) : (
                            <Typography fontWeight={600}>Game {currentGame.id.slice(0, 8)}</Typography>
                          )}
                          <Typography variant="body2" color="text.secondary">
                            {formatTimeControl(currentGame.timeControl)}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            Status: {currentGame.status}
                          </Typography>
                        </Box>
                        <Button
                          component={RouterLink}
                          to={`/play/${encodeURIComponent(currentGame.id)}`}
                          variant={isCurrentGameActive ? "contained" : "outlined"}
                          size="small"
                          startIcon={<PlayArrowRoundedIcon />}
                        >
                          {isCurrentGameActive ? "Continue" : "Review"}
                        </Button>
                      </Stack>
                    </Box>
                  ) : (
                    <Typography color="text.secondary">
                      No game yet. Join queue to start one.
                    </Typography>
                  )}
                </Stack>
              </CardContent>
            </Card>
          </Stack>
        </Grid>
      </Grid>
    </AnimatedPage>
  );
}
