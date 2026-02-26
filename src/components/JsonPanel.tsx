import { Alert, Card, CardContent, Stack, Typography } from "@mui/material";

interface JsonPanelProps {
  title: string;
  data?: unknown;
  error?: string | null;
  emptyMessage?: string;
}

export function JsonPanel({
  title,
  data,
  error,
  emptyMessage = "No data yet.",
}: JsonPanelProps) {
  return (
    <Card>
      <CardContent>
        <Stack spacing={1.5}>
          <Typography variant="h6">{title}</Typography>
          {error ? <Alert severity="error">{error}</Alert> : null}
          {data !== undefined ? (
            <pre>{JSON.stringify(data, null, 2)}</pre>
          ) : (
            <Typography color="text.secondary">{emptyMessage}</Typography>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
