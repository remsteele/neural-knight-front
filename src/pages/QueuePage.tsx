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

export function QueuePage() {
  const [ratingPreference, setRatingPreference] = useState("balanced");
  const [timeControl, setTimeControl] = useState("blitz-5|0");

  const joinMutation = useMutation({
    mutationFn: () =>
      apiClient.queueJoin({
        rating_preference: ratingPreference,
        time_control: timeControl,
      }),
  });

  const leaveMutation = useMutation({
    mutationFn: () => apiClient.queueLeave(),
  });

  const statusMutation = useMutation({
    mutationFn: () => apiClient.queueStatus(),
  });

  const handleJoin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    joinMutation.mutate();
  };

  return (
    <AnimatedPage>
      <PageHeader
        title="Queue"
        description="Matchmaking queue controls from the queue API."
      />

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, lg: 4 }}>
          <Card>
            <CardContent>
              <Stack component="form" spacing={2} onSubmit={handleJoin}>
                <TextField
                  label="Rating preference"
                  value={ratingPreference}
                  onChange={(event) => setRatingPreference(event.target.value)}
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
                <Button type="submit" variant="contained" disabled={joinMutation.isPending}>
                  {joinMutation.isPending ? "Joining..." : "POST /api/v1/queue/join"}
                </Button>
                <Button
                  variant="outlined"
                  onClick={() => statusMutation.mutate()}
                  disabled={statusMutation.isPending}
                >
                  {statusMutation.isPending
                    ? "Checking..."
                    : "GET /api/v1/queue/status"}
                </Button>
                <Button
                  variant="outlined"
                  color="warning"
                  onClick={() => leaveMutation.mutate()}
                  disabled={leaveMutation.isPending}
                >
                  {leaveMutation.isPending
                    ? "Leaving..."
                    : "POST /api/v1/queue/leave"}
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 8 }}>
          <Stack spacing={2.5}>
            <JsonPanel
              title="Join Queue Result"
              data={joinMutation.data}
              error={joinMutation.isError ? getErrorMessage(joinMutation.error) : null}
            />
            <JsonPanel
              title="Queue Status Result"
              data={statusMutation.data}
              error={statusMutation.isError ? getErrorMessage(statusMutation.error) : null}
            />
            <JsonPanel
              title="Leave Queue Result"
              data={leaveMutation.data}
              error={leaveMutation.isError ? getErrorMessage(leaveMutation.error) : null}
            />
          </Stack>
        </Grid>
      </Grid>
    </AnimatedPage>
  );
}
