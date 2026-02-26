import {
  Alert,
  Button,
  Stack,
  Typography,
} from "@mui/material";
import Grid from "@mui/material/Grid2";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { AnimatedPage } from "../components/AnimatedPage";
import { JsonPanel } from "../components/JsonPanel";
import { PageHeader } from "../components/PageHeader";
import { getErrorMessage } from "../utils/error";

export function AuthSessionPage() {
  const navigate = useNavigate();
  const { refreshToken, fetchMe, refreshSession, logout, logoutAll, user } = useAuth();

  const meMutation = useMutation({ mutationFn: fetchMe });
  const refreshMutation = useMutation({ mutationFn: refreshSession });
  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      navigate("/login", { replace: true });
    },
  });
  const logoutAllMutation = useMutation({
    mutationFn: logoutAll,
    onSuccess: () => {
      navigate("/login", { replace: true });
    },
  });

  return (
    <AnimatedPage>
      <PageHeader
        title="Auth Session"
        description="Manage authenticated identity and token lifecycle endpoints."
      />

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Stack spacing={1.5}>
            <Button
              variant="contained"
              onClick={() => meMutation.mutate()}
              disabled={meMutation.isPending}
            >
              {meMutation.isPending ? "Loading..." : "GET /api/v1/auth/me"}
            </Button>
            <Button
              variant="contained"
              color="secondary"
              onClick={() => refreshMutation.mutate()}
              disabled={refreshMutation.isPending || !refreshToken}
            >
              {refreshMutation.isPending
                ? "Refreshing..."
                : "POST /api/v1/auth/refresh"}
            </Button>
            <Button
              variant="outlined"
              color="warning"
              onClick={() => logoutMutation.mutate()}
              disabled={logoutMutation.isPending}
            >
              {logoutMutation.isPending
                ? "Logging out..."
                : "POST /api/v1/auth/logout"}
            </Button>
            <Button
              variant="outlined"
              color="error"
              onClick={() => logoutAllMutation.mutate()}
              disabled={logoutAllMutation.isPending}
            >
              {logoutAllMutation.isPending
                ? "Revoking all..."
                : "POST /api/v1/auth/logout-all"}
            </Button>
            {!refreshToken ? (
              <Alert severity="info">
                No refresh token detected. Log in again before testing refresh.
              </Alert>
            ) : null}
          </Stack>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Stack spacing={2.5}>
            <JsonPanel
              title="Current User (cached)"
              data={user}
              emptyMessage="No cached user profile yet."
            />
            <JsonPanel
              title="GET /auth/me result"
              data={meMutation.data}
              error={meMutation.isError ? getErrorMessage(meMutation.error) : null}
            />
            <JsonPanel
              title="POST /auth/refresh result"
              data={refreshMutation.data}
              error={
                refreshMutation.isError ? getErrorMessage(refreshMutation.error) : null
              }
            />
          </Stack>
        </Grid>

        {(logoutMutation.isError || logoutAllMutation.isError) && (
          <Grid size={{ xs: 12 }}>
            <Alert severity="error">
              {logoutMutation.isError
                ? getErrorMessage(logoutMutation.error)
                : getErrorMessage(logoutAllMutation.error)}
            </Alert>
          </Grid>
        )}

        <Grid size={{ xs: 12 }}>
          <Typography color="text.secondary">
            Covered endpoints: `POST /auth/logout`, `POST /auth/logout-all`, `GET /auth/me`, `POST /auth/refresh`.
          </Typography>
        </Grid>
      </Grid>
    </AnimatedPage>
  );
}
