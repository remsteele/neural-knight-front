import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Link,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { FormEvent, useState } from "react";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { useAuth } from "../auth/AuthContext";
import { AnimatedPage } from "../components/AnimatedPage";
import { getErrorMessage } from "../utils/error";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  const from =
    (location.state as { from?: { pathname?: string } } | undefined)?.from
      ?.pathname ?? "/home";

  const loginMutation = useMutation({
    mutationFn: login,
    onSuccess: () => {
      navigate(from, { replace: true });
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    loginMutation.mutate({
      identifier,
      password,
    });
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        px: 2,
      }}
    >
      <AnimatedPage>
        <Card sx={{ width: "100%", maxWidth: 480 }}>
          <CardContent>
            <Stack spacing={3} component="form" onSubmit={handleSubmit}>
              <Box>
                <Typography variant="h4">Neural Knight</Typography>
                <Typography color="text.secondary">
                  Sign in to queue for games, play live matches, and track your progress.
                </Typography>
              </Box>

              {loginMutation.isError ? (
                <Alert severity="error">{getErrorMessage(loginMutation.error)}</Alert>
              ) : null}

              <TextField
                label="Username or Email"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                required
                fullWidth
              />
              <TextField
                label="Password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                fullWidth
              />
              <Button type="submit" variant="contained" size="large" disabled={loginMutation.isPending}>
                {loginMutation.isPending ? "Signing in..." : "Sign in"}
              </Button>

              <Typography color="text.secondary">
                New here?{" "}
                <Link component={RouterLink} to="/register">
                  Create an account
                </Link>
              </Typography>
            </Stack>
          </CardContent>
        </Card>
      </AnimatedPage>
    </Box>
  );
}
