import { Button, Stack } from "@mui/material";
import Grid from "@mui/material/Grid2";
import { useMutation } from "@tanstack/react-query";
import FavoriteRoundedIcon from "@mui/icons-material/FavoriteRounded";
import { apiClient } from "../api/client";
import { AnimatedPage } from "../components/AnimatedPage";
import { JsonPanel } from "../components/JsonPanel";
import { PageHeader } from "../components/PageHeader";
import { getErrorMessage } from "../utils/error";

export function HealthPage() {
  const healthMutation = useMutation({
    mutationFn: () => apiClient.health(),
  });

  return (
    <AnimatedPage>
      <PageHeader
        title="Health"
        description="Public `/health` endpoint check."
        action={
          <Button
            variant="contained"
            startIcon={<FavoriteRoundedIcon />}
            onClick={() => healthMutation.mutate()}
            disabled={healthMutation.isPending}
          >
            {healthMutation.isPending ? "Pinging..." : "Ping Health"}
          </Button>
        }
      />

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12 }}>
          <JsonPanel
            title="Health response"
            data={healthMutation.data}
            error={healthMutation.isError ? getErrorMessage(healthMutation.error) : null}
            emptyMessage="Click Ping Health to call GET /health."
          />
        </Grid>
      </Grid>

      <Stack mt={2}>
        <JsonPanel
          title="Endpoint"
          data={{ method: "GET", path: "/health", auth: "none" }}
        />
      </Stack>
    </AnimatedPage>
  );
}
