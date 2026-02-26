import {
  Button,
  Card,
  CardContent,
  Stack,
  TextField,
} from "@mui/material";
import Grid from "@mui/material/Grid2";
import { FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiClient } from "../api/client";
import { AnimatedPage } from "../components/AnimatedPage";
import { JsonPanel } from "../components/JsonPanel";
import { PageHeader } from "../components/PageHeader";
import { getErrorMessage } from "../utils/error";

export function UsersPage() {
  const [leaderLimit, setLeaderLimit] = useState("25");
  const [leaderOffset, setLeaderOffset] = useState("0");
  const [userId, setUserId] = useState("");

  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [countryCode, setCountryCode] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  const leaderboardMutation = useMutation({
    mutationFn: () =>
      apiClient.leaderboard({
        limit: Number(leaderLimit),
        offset: Number(leaderOffset),
      }),
  });

  const userMutation = useMutation({
    mutationFn: () => apiClient.getUser(userId),
  });

  const profileMutation = useMutation({
    mutationFn: () =>
      apiClient.updateProfile({
        display_name: displayName || undefined,
        bio: bio || undefined,
        country_code: countryCode || undefined,
        avatar_url: avatarUrl || undefined,
      }),
  });

  const handleLeaderboard = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    leaderboardMutation.mutate();
  };

  const handleUserLookup = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    userMutation.mutate();
  };

  const handleProfileUpdate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    profileMutation.mutate();
  };

  return (
    <AnimatedPage>
      <PageHeader
        title="Users"
        description="Leaderboard, profile update, and user lookup API coverage."
      />

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, lg: 4 }}>
          <Stack spacing={2.5}>
            <Card>
              <CardContent>
                <Stack component="form" spacing={2} onSubmit={handleLeaderboard}>
                  <TextField
                    label="Leaderboard limit"
                    value={leaderLimit}
                    onChange={(event) => setLeaderLimit(event.target.value)}
                    type="number"
                    fullWidth
                  />
                  <TextField
                    label="Leaderboard offset"
                    value={leaderOffset}
                    onChange={(event) => setLeaderOffset(event.target.value)}
                    type="number"
                    fullWidth
                  />
                  <Button type="submit" variant="contained" disabled={leaderboardMutation.isPending}>
                    {leaderboardMutation.isPending
                      ? "Loading..."
                      : "GET /api/v1/users/leaderboard"}
                  </Button>
                </Stack>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Stack component="form" spacing={2} onSubmit={handleUserLookup}>
                  <TextField
                    label="User ID"
                    value={userId}
                    onChange={(event) => setUserId(event.target.value)}
                    required
                    fullWidth
                  />
                  <Button type="submit" variant="contained" disabled={userMutation.isPending}>
                    {userMutation.isPending ? "Loading..." : "GET /api/v1/users/{id}"}
                  </Button>
                </Stack>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Stack component="form" spacing={2} onSubmit={handleProfileUpdate}>
                  <TextField
                    label="Display name"
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    fullWidth
                  />
                  <TextField
                    label="Bio"
                    value={bio}
                    onChange={(event) => setBio(event.target.value)}
                    multiline
                    minRows={2}
                    fullWidth
                  />
                  <TextField
                    label="Country code"
                    value={countryCode}
                    onChange={(event) => setCountryCode(event.target.value)}
                    fullWidth
                  />
                  <TextField
                    label="Avatar URL"
                    value={avatarUrl}
                    onChange={(event) => setAvatarUrl(event.target.value)}
                    fullWidth
                  />
                  <Button type="submit" variant="contained" disabled={profileMutation.isPending}>
                    {profileMutation.isPending
                      ? "Updating..."
                      : "PATCH /api/v1/users/me/profile"}
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          </Stack>
        </Grid>

        <Grid size={{ xs: 12, lg: 8 }}>
          <Stack spacing={2.5}>
            <JsonPanel
              title="Leaderboard Result"
              data={leaderboardMutation.data}
              error={
                leaderboardMutation.isError
                  ? getErrorMessage(leaderboardMutation.error)
                  : null
              }
            />
            <JsonPanel
              title="User Lookup Result"
              data={userMutation.data}
              error={userMutation.isError ? getErrorMessage(userMutation.error) : null}
            />
            <JsonPanel
              title="Profile Update Result"
              data={profileMutation.data}
              error={
                profileMutation.isError ? getErrorMessage(profileMutation.error) : null
              }
            />
          </Stack>
        </Grid>
      </Grid>
    </AnimatedPage>
  );
}
