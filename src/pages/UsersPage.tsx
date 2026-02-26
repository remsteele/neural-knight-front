import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Avatar,
  Button,
  Card,
  CardContent,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import Grid from "@mui/material/Grid2";
import SaveRoundedIcon from "@mui/icons-material/SaveRounded";
import FlagRoundedIcon from "@mui/icons-material/FlagRounded";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { AnimatedPage } from "../components/AnimatedPage";
import { PageHeader } from "../components/PageHeader";
import { extractLeaderboard, extractProfile, getUserLabel } from "../chess/normalize";
import { getErrorMessage } from "../utils/error";

const countries = [
  { value: "", label: "Unspecified" },
  { value: "US", label: "United States" },
  { value: "CA", label: "Canada" },
  { value: "GB", label: "United Kingdom" },
  { value: "DE", label: "Germany" },
  { value: "IN", label: "India" },
  { value: "BR", label: "Brazil" },
  { value: "FR", label: "France" },
];

export function UsersPage() {
  const { fetchMe } = useAuth();
  const queryClient = useQueryClient();

  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [countryCode, setCountryCode] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [leaderLimit, setLeaderLimit] = useState(20);
  const [leaderOffset, setLeaderOffset] = useState(0);

  const meQuery = useQuery({
    queryKey: ["profile", "me"],
    queryFn: fetchMe,
  });

  const leaderboardQuery = useQuery({
    queryKey: ["profile", "leaderboard", leaderLimit, leaderOffset],
    queryFn: () =>
      apiClient.leaderboard({
        limit: leaderLimit,
        offset: leaderOffset,
      }),
    placeholderData: (previous) => previous,
  });

  const updateProfileMutation = useMutation({
    mutationFn: () =>
      apiClient.updateProfile({
        display_name: displayName || undefined,
        bio: bio || undefined,
        country_code: countryCode || undefined,
        avatar_url: avatarUrl || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      queryClient.invalidateQueries({ queryKey: ["home"] });
    },
  });

  const profile = useMemo(() => extractProfile(meQuery.data), [meQuery.data]);
  const leaderboard = useMemo(
    () => extractLeaderboard(leaderboardQuery.data),
    [leaderboardQuery.data],
  );

  useEffect(() => {
    setDisplayName(profile.displayName ?? "");
    setBio(profile.bio ?? "");
    setCountryCode(profile.countryCode ?? "");
    setAvatarUrl(profile.avatarUrl ?? "");
  }, [profile.avatarUrl, profile.bio, profile.countryCode, profile.displayName]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    updateProfileMutation.mutate();
  };

  return (
    <AnimatedPage>
      <PageHeader
        title="Profile"
        description="Manage your account profile and track leaderboard position."
      />

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, lg: 4 }}>
          <Stack spacing={2.5}>
            <Card>
              <CardContent>
                <Stack spacing={1.5} alignItems="center" textAlign="center">
                  <Avatar
                    src={profile.avatarUrl ?? undefined}
                    sx={{ width: 80, height: 80, bgcolor: "primary.main" }}
                  >
                    {getUserLabel(profile).slice(0, 1).toUpperCase()}
                  </Avatar>
                  <Typography variant="h6">{getUserLabel(profile)}</Typography>
                  <Typography color="text.secondary">
                    Rating {profile.rating ?? "--"}
                  </Typography>
                </Stack>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Stack component="form" spacing={1.8} onSubmit={handleSubmit}>
                  <TextField
                    label="Display Name"
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    fullWidth
                  />
                  <TextField
                    label="Bio"
                    value={bio}
                    onChange={(event) => setBio(event.target.value)}
                    multiline
                    minRows={3}
                    fullWidth
                  />
                  <TextField
                    select
                    label="Country"
                    value={countryCode}
                    onChange={(event) => setCountryCode(event.target.value)}
                    fullWidth
                  >
                    {countries.map((country) => (
                      <MenuItem key={country.value} value={country.value}>
                        {country.label}
                      </MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    label="Avatar URL"
                    value={avatarUrl}
                    onChange={(event) => setAvatarUrl(event.target.value)}
                    fullWidth
                  />
                  <Button
                    type="submit"
                    variant="contained"
                    startIcon={<SaveRoundedIcon />}
                    disabled={updateProfileMutation.isPending}
                  >
                    {updateProfileMutation.isPending ? "Saving..." : "Save Profile"}
                  </Button>
                  {updateProfileMutation.isError ? (
                    <Alert severity="error">
                      {getErrorMessage(updateProfileMutation.error)}
                    </Alert>
                  ) : null}
                  {updateProfileMutation.isSuccess ? (
                    <Alert severity="success">Profile saved.</Alert>
                  ) : null}
                </Stack>
              </CardContent>
            </Card>
          </Stack>
        </Grid>

        <Grid size={{ xs: 12, lg: 8 }}>
          <Card>
            <CardContent>
              <Stack spacing={1.5}>
                <Typography variant="h6">Leaderboard</Typography>
                <Stack direction="row" spacing={1}>
                  <TextField
                    label="Limit"
                    value={leaderLimit}
                    type="number"
                    onChange={(event) => {
                      const parsed = Number(event.target.value);
                      if (Number.isFinite(parsed) && parsed > 0 && parsed <= 100) {
                        setLeaderLimit(parsed);
                        setLeaderOffset(0);
                      }
                    }}
                    sx={{ maxWidth: 140 }}
                  />
                  <Button
                    variant="outlined"
                    disabled={leaderOffset === 0}
                    onClick={() =>
                      setLeaderOffset((current) => Math.max(0, current - leaderLimit))
                    }
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outlined"
                    disabled={leaderboard.length < leaderLimit}
                    onClick={() => setLeaderOffset((current) => current + leaderLimit)}
                  >
                    Next
                  </Button>
                </Stack>

                {leaderboard.length === 0 ? (
                  <Typography color="text.secondary">
                    Leaderboard is currently unavailable.
                  </Typography>
                ) : (
                  leaderboard.map((entry) => (
                    <Stack
                      key={`${entry.rank}-${entry.id ?? entry.username ?? "player"}`}
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      sx={{
                        border: "1px solid",
                        borderColor: "divider",
                        borderRadius: 2,
                        px: 1.5,
                        py: 1.2,
                      }}
                    >
                      <Stack direction="row" spacing={1.2} alignItems="center">
                        <Avatar src={entry.avatarUrl ?? undefined} sx={{ width: 30, height: 30 }}>
                          {getUserLabel(entry).slice(0, 1).toUpperCase()}
                        </Avatar>
                        <Stack>
                          <Typography variant="body2" fontWeight={600}>
                            #{entry.rank} {getUserLabel(entry)}
                          </Typography>
                          {entry.countryCode ? (
                            <Typography variant="caption" color="text.secondary">
                              <FlagRoundedIcon sx={{ fontSize: 13, verticalAlign: "text-bottom", mr: 0.3 }} />
                              {entry.countryCode}
                            </Typography>
                          ) : null}
                        </Stack>
                      </Stack>
                      <Typography fontWeight={700}>{entry.rating ?? "--"}</Typography>
                    </Stack>
                  ))
                )}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </AnimatedPage>
  );
}
