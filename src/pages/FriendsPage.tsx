import { useMemo, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import Grid from "@mui/material/Grid2";
import PersonAddRoundedIcon from "@mui/icons-material/PersonAddRounded";
import SportsEsportsRoundedIcon from "@mui/icons-material/SportsEsportsRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { apiClient } from "../api/client";
import {
  ChallengeSnapshot,
  extractGame,
  extractSocialOverview,
  formatTimeControl,
  SocialUserSnapshot,
} from "../chess/normalize";
import { AnimatedPage } from "../components/AnimatedPage";
import { PageHeader } from "../components/PageHeader";
import { getErrorMessage } from "../utils/error";

const timeControlOptions = [
  { value: "bullet_1_0", label: "Bullet 1+0" },
  { value: "blitz_3_2", label: "Blitz 3+2" },
  { value: "blitz_5_0", label: "Blitz 5+0" },
  { value: "rapid_10_0", label: "Rapid 10+0" },
  { value: "rapid_15_10", label: "Rapid 15+10" },
];

function userLabel(user: SocialUserSnapshot) {
  return user.displayName ?? user.username ?? (user.userId ? `Player ${user.userId.slice(0, 6)}` : "Player");
}

function challengeLabel(challenge: ChallengeSnapshot) {
  return challenge.sourceGameId ? "Rematch" : "Challenge";
}

export function FriendsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [friendUsername, setFriendUsername] = useState("");
  const [challengeTimeControl, setChallengeTimeControl] = useState("blitz_5_0");
  const [challengeRated, setChallengeRated] = useState(true);

  const overviewQuery = useQuery({
    queryKey: ["friends", "overview"],
    queryFn: () => apiClient.friendsOverview({ limit: 50, offset: 0 }),
    refetchInterval: 6000,
  });

  const overview = useMemo(() => extractSocialOverview(overviewQuery.data), [overviewQuery.data]);
  const pendingOutgoingChallengees = useMemo(() => {
    const ids = new Set<string>();
    for (const challenge of overview.outgoingChallenges) {
      if (challenge.challengee.userId) {
        ids.add(challenge.challengee.userId);
      }
    }
    return ids;
  }, [overview.outgoingChallenges]);

  const invalidateSocial = () => {
    queryClient.invalidateQueries({ queryKey: ["friends"] });
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
  };

  const sendFriendRequestMutation = useMutation({
    mutationFn: () => apiClient.sendFriendRequest({ username: friendUsername.trim() }),
    onSuccess: () => {
      setFriendUsername("");
      invalidateSocial();
    },
  });

  const acceptFriendRequestMutation = useMutation({
    mutationFn: (id: string) => apiClient.acceptFriendRequest(id),
    onSuccess: invalidateSocial,
  });

  const declineFriendRequestMutation = useMutation({
    mutationFn: (id: string) => apiClient.declineFriendRequest(id),
    onSuccess: invalidateSocial,
  });

  const removeFriendMutation = useMutation({
    mutationFn: (id: string) => apiClient.removeFriend(id),
    onSuccess: invalidateSocial,
  });

  const createChallengeMutation = useMutation({
    mutationFn: (opponentId: string) =>
      apiClient.createChallenge({
        opponent_id: opponentId,
        time_control: challengeTimeControl,
        is_rated: challengeRated,
      }),
    onSuccess: invalidateSocial,
  });

  const acceptChallengeMutation = useMutation({
    mutationFn: (id: string) => apiClient.acceptChallenge(id),
    onSuccess: (payload) => {
      invalidateSocial();
      const payloadRecord = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : null;
      const game = extractGame(payloadRecord?.game);
      if (game?.id) {
        navigate(`/play/${encodeURIComponent(game.id)}`);
      }
    },
  });

  const declineChallengeMutation = useMutation({
    mutationFn: (id: string) => apiClient.declineChallenge(id),
    onSuccess: invalidateSocial,
  });

  const cancelChallengeMutation = useMutation({
    mutationFn: (id: string) => apiClient.cancelChallenge(id),
    onSuccess: invalidateSocial,
  });

  const actionError =
    sendFriendRequestMutation.error ??
    acceptFriendRequestMutation.error ??
    declineFriendRequestMutation.error ??
    removeFriendMutation.error ??
    createChallengeMutation.error ??
    acceptChallengeMutation.error ??
    declineChallengeMutation.error ??
    cancelChallengeMutation.error;

  return (
    <AnimatedPage>
      <PageHeader
        title="Friends & Challenges"
        description="Send friend requests, see online status, challenge directly, and manage rematch requests."
      />

      {actionError ? (
        <Alert severity="error" sx={{ mb: 2 }}>
          {getErrorMessage(actionError)}
        </Alert>
      ) : null}

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, lg: 4 }}>
          <Card>
            <CardContent>
              <Stack spacing={2}>
                <Typography variant="h6">Add Friend</Typography>
                <TextField
                  label="Username"
                  value={friendUsername}
                  onChange={(event) => setFriendUsername(event.target.value)}
                  placeholder="Type exact username"
                  fullWidth
                />
                <Button
                  variant="contained"
                  startIcon={<PersonAddRoundedIcon />}
                  disabled={friendUsername.trim().length < 3 || sendFriendRequestMutation.isPending}
                  onClick={() => sendFriendRequestMutation.mutate()}
                >
                  {sendFriendRequestMutation.isPending ? "Sending..." : "Send Friend Request"}
                </Button>
              </Stack>
            </CardContent>
          </Card>

          <Card sx={{ mt: 2.5 }}>
            <CardContent>
              <Stack spacing={1.6}>
                <Typography variant="h6">Challenge Settings</Typography>
                <TextField
                  select
                  label="Time Control"
                  value={challengeTimeControl}
                  onChange={(event) => setChallengeTimeControl(event.target.value)}
                  fullWidth
                >
                  {timeControlOptions.map((option) => (
                    <MenuItem key={option.value} value={option.value}>
                      {option.label}
                    </MenuItem>
                  ))}
                </TextField>
                <FormControlLabel
                  control={(
                    <Switch
                      checked={challengeRated}
                      onChange={(event) => setChallengeRated(event.target.checked)}
                    />
                  )}
                  label="Rated challenge"
                />
                <Typography variant="body2" color="text.secondary">
                  Unread notifications: {overview.unreadNotifications}
                </Typography>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 8 }}>
          <Stack spacing={2.5}>
            <Card>
              <CardContent>
                <Stack spacing={1.2}>
                  <Typography variant="h6">Friends ({overview.friends.length})</Typography>
                  {overview.friends.length === 0 ? (
                    <Typography color="text.secondary">No friends yet.</Typography>
                  ) : (
                    overview.friends.map((entry) => (
                      <Box key={entry.friendshipId ?? entry.friend.userId} sx={{ p: 1, border: "1px solid", borderColor: "divider", borderRadius: 2 }}>
                        <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                          <Stack direction="row" spacing={1} alignItems="center" minWidth={0}>
                            <Avatar src={entry.friend.avatarUrl ?? undefined}>
                              {userLabel(entry.friend).slice(0, 1).toUpperCase()}
                            </Avatar>
                            <Box minWidth={0}>
                              <Typography fontWeight={700} noWrap>
                                {userLabel(entry.friend)}
                              </Typography>
                              <Typography variant="body2" color="text.secondary" noWrap>
                                Rating {entry.friend.rating ?? "--"} • {entry.friend.isOnline ? "Online" : "Offline"}
                              </Typography>
                            </Box>
                          </Stack>
                          <Stack direction="row" spacing={1}>
                            <Button
                              size="small"
                              variant="contained"
                              startIcon={<SportsEsportsRoundedIcon />}
                              disabled={
                                !entry.friend.userId ||
                                createChallengeMutation.isPending ||
                                pendingOutgoingChallengees.has(entry.friend.userId)
                              }
                              onClick={() => entry.friend.userId && createChallengeMutation.mutate(entry.friend.userId)}
                            >
                              {entry.friend.userId && pendingOutgoingChallengees.has(entry.friend.userId) ? "Pending" : "Challenge"}
                            </Button>
                            <Button
                              size="small"
                              variant="outlined"
                              color="error"
                              startIcon={<DeleteOutlineRoundedIcon />}
                              disabled={!entry.friend.userId || removeFriendMutation.isPending}
                              onClick={() => entry.friend.userId && removeFriendMutation.mutate(entry.friend.userId)}
                            >
                              Remove
                            </Button>
                          </Stack>
                        </Stack>
                      </Box>
                    ))
                  )}
                </Stack>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>Incoming Requests</Typography>
                {overview.incomingRequests.length === 0 ? (
                  <Typography color="text.secondary">No incoming requests.</Typography>
                ) : (
                  <Stack spacing={1}>
                    {overview.incomingRequests.map((request) => (
                      <Stack key={request.id} direction="row" justifyContent="space-between" alignItems="center">
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Avatar src={request.requester.avatarUrl ?? undefined}>
                            {userLabel(request.requester).slice(0, 1).toUpperCase()}
                          </Avatar>
                          <Typography>{userLabel(request.requester)}</Typography>
                        </Stack>
                        <Stack direction="row" spacing={1}>
                          <Button
                            size="small"
                            variant="contained"
                            startIcon={<CheckRoundedIcon />}
                            disabled={!request.id || acceptFriendRequestMutation.isPending}
                            onClick={() => request.id && acceptFriendRequestMutation.mutate(request.id)}
                          >
                            Accept
                          </Button>
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<CloseRoundedIcon />}
                            disabled={!request.id || declineFriendRequestMutation.isPending}
                            onClick={() => request.id && declineFriendRequestMutation.mutate(request.id)}
                          >
                            Decline
                          </Button>
                        </Stack>
                      </Stack>
                    ))}
                  </Stack>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>Outgoing Requests</Typography>
                {overview.outgoingRequests.length === 0 ? (
                  <Typography color="text.secondary">No pending outgoing requests.</Typography>
                ) : (
                  <Stack spacing={1}>
                    {overview.outgoingRequests.map((request) => (
                      <Stack key={request.id} direction="row" justifyContent="space-between" alignItems="center">
                        <Typography>{userLabel(request.receiver)}</Typography>
                        <Chip size="small" label="Pending" />
                      </Stack>
                    ))}
                  </Stack>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>Incoming Challenges</Typography>
                {overview.incomingChallenges.length === 0 ? (
                  <Typography color="text.secondary">No incoming challenges.</Typography>
                ) : (
                  <Stack spacing={1.2}>
                    {overview.incomingChallenges.map((challenge) => (
                      <Box key={challenge.id}>
                        <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                          <Box>
                            <Typography fontWeight={700}>
                              {challengeLabel(challenge)} from {userLabel(challenge.challenger)}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              {formatTimeControl(challenge.timeControl)} • {challenge.isRated ? "Rated" : "Casual"}
                            </Typography>
                          </Box>
                          <Stack direction="row" spacing={1}>
                            <Button
                              size="small"
                              variant="contained"
                              onClick={() => challenge.id && acceptChallengeMutation.mutate(challenge.id)}
                              disabled={!challenge.id || acceptChallengeMutation.isPending}
                            >
                              Accept
                            </Button>
                            <Button
                              size="small"
                              variant="outlined"
                              onClick={() => challenge.id && declineChallengeMutation.mutate(challenge.id)}
                              disabled={!challenge.id || declineChallengeMutation.isPending}
                            >
                              Decline
                            </Button>
                          </Stack>
                        </Stack>
                        <Divider sx={{ mt: 1 }} />
                      </Box>
                    ))}
                  </Stack>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>Outgoing Challenges</Typography>
                {overview.outgoingChallenges.length === 0 ? (
                  <Typography color="text.secondary">No pending outgoing challenges.</Typography>
                ) : (
                  <Stack spacing={1.2}>
                    {overview.outgoingChallenges.map((challenge) => (
                      <Stack key={challenge.id} direction="row" justifyContent="space-between" alignItems="center">
                        <Box>
                          <Typography fontWeight={700}>
                            {challengeLabel(challenge)} to {userLabel(challenge.challengee)}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            {formatTimeControl(challenge.timeControl)} • {challenge.isRated ? "Rated" : "Casual"}
                          </Typography>
                        </Box>
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => challenge.id && cancelChallengeMutation.mutate(challenge.id)}
                          disabled={!challenge.id || cancelChallengeMutation.isPending}
                        >
                          Cancel
                        </Button>
                      </Stack>
                    ))}
                  </Stack>
                )}
              </CardContent>
            </Card>
          </Stack>
        </Grid>
      </Grid>
    </AnimatedPage>
  );
}
