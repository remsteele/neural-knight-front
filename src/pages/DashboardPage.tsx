import {
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Stack,
  Typography,
} from "@mui/material";
import Grid from "@mui/material/Grid2";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import { Link as RouterLink } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { AnimatedPage } from "../components/AnimatedPage";
import { PageHeader } from "../components/PageHeader";

const quickLinks = [
  {
    title: "Game Operations",
    description: "Create games, manage moves, finish/abort, and inspect chat.",
    to: "/games",
  },
  {
    title: "Queue Matchmaking",
    description: "Join queue with preferences and monitor queue status.",
    to: "/queue",
  },
  {
    title: "User Management",
    description: "Leaderboard, profile updates, and user lookups.",
    to: "/users",
  },
  {
    title: "Auth Session",
    description: "Refresh tokens, verify identity, logout controls.",
    to: "/auth-session",
  },
  {
    title: "Health Check",
    description: "Ping backend service health endpoint.",
    to: "/health",
  },
];

export function DashboardPage() {
  const { user, fetchMe } = useAuth();

  const healthQuery = useQuery({
    queryKey: ["health", "dashboard"],
    queryFn: () => apiClient.health(),
  });

  const meQuery = useQuery({
    queryKey: ["auth", "me", "dashboard"],
    queryFn: fetchMe,
  });

  return (
    <AnimatedPage>
      <PageHeader
        title="Control Center"
        description="Neural Knight frontend mapped to every endpoint in the Swagger docs."
        action={
          <Button component={RouterLink} to="/games" variant="contained">
            Open Gameplay
          </Button>
        }
      />

      <Grid container spacing={2.5} mb={2.5}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card>
            <CardContent>
              <Stack spacing={1}>
                <Typography variant="subtitle2" color="text.secondary">
                  Session
                </Typography>
                <Typography variant="h5">
                  {meQuery.isFetching ? "Syncing..." : "Authenticated"}
                </Typography>
                <Typography color="text.secondary" sx={{ minHeight: 24 }}>
                  {typeof user === "object" && user ? "Profile loaded" : "No profile cached yet"}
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
                  API Health
                </Typography>
                <Typography variant="h5">
                  {healthQuery.isFetching
                    ? "Checking..."
                    : healthQuery.isError
                      ? "Unreachable"
                      : "Online"}
                </Typography>
                <Box>
                  <Chip
                    label={healthQuery.isError ? "Error" : "Operational"}
                    color={healthQuery.isError ? "error" : "success"}
                    size="small"
                  />
                </Box>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Card>
            <CardContent>
              <Stack spacing={1}>
                <Typography variant="subtitle2" color="text.secondary">
                  Endpoint Coverage
                </Typography>
                <Typography variant="h5">22 operations</Typography>
                <Typography color="text.secondary">
                  auth, games, chat, queue, users, health
                </Typography>
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={2.5}>
        {quickLinks.map((link) => (
          <Grid key={link.to} size={{ xs: 12, md: 6, xl: 4 }}>
            <Card>
              <CardActionArea component={RouterLink} to={link.to}>
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                    <Typography variant="h6">{link.title}</Typography>
                    <ChevronRightRoundedIcon color="action" />
                  </Stack>
                  <Typography color="text.secondary">{link.description}</Typography>
                </CardContent>
              </CardActionArea>
            </Card>
          </Grid>
        ))}
      </Grid>
    </AnimatedPage>
  );
}
