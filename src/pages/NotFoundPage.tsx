import { Box, Button, Stack, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";

export function NotFoundPage() {
  return (
    <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center", px: 2 }}>
      <Stack spacing={2} alignItems="center" textAlign="center">
        <Typography variant="h3">404</Typography>
        <Typography variant="h6">Square not found.</Typography>
        <Button component={RouterLink} to="/dashboard" variant="contained">
          Return to Dashboard
        </Button>
      </Stack>
    </Box>
  );
}
