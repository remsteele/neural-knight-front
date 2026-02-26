import { Component, ErrorInfo, ReactNode } from "react";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";

interface PlayErrorBoundaryProps {
  children: ReactNode;
}

interface PlayErrorBoundaryState {
  hasError: boolean;
  message: string | null;
  details: string | null;
}

export class PlayErrorBoundary extends Component<
  PlayErrorBoundaryProps,
  PlayErrorBoundaryState
> {
  state: PlayErrorBoundaryState = {
    hasError: false,
    message: null,
    details: null,
  };

  static getDerivedStateFromError(error: unknown): PlayErrorBoundaryState {
    const message = error instanceof Error ? error.message : "Unexpected runtime error";
    return {
      hasError: true,
      message,
      details: null,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("PlayErrorBoundary", error, errorInfo);
    const stack = typeof error?.stack === "string" ? error.stack : "";
    const componentStack = typeof errorInfo?.componentStack === "string" ? errorInfo.componentStack : "";
    const details = `${stack}\n${componentStack}`.trim();
    this.setState({ details: details || null });
  }

  private reset = () => {
    this.setState({ hasError: false, message: null, details: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <Box
          sx={{
            minHeight: "100%",
            display: "grid",
            placeItems: "center",
            px: 2,
          }}
        >
          <Stack spacing={1.5} sx={{ width: "100%", maxWidth: 560 }}>
            <Typography variant="h5" fontWeight={700}>
              Could not open live game
            </Typography>
            <Alert severity="error">
              {this.state.message ?? "Something went wrong while rendering this game."}
            </Alert>
            {this.state.details ? (
              <Box
                sx={{
                  p: 1,
                  border: "1px solid",
                  borderColor: "divider",
                  borderRadius: 1,
                  bgcolor: "background.paper",
                  maxHeight: 180,
                  overflow: "auto",
                }}
              >
                <Typography variant="caption" sx={{ whiteSpace: "pre-wrap" }}>
                  {this.state.details}
                </Typography>
              </Box>
            ) : null}
            <Stack direction="row" spacing={1}>
              <Button variant="contained" onClick={this.reset}>
                Retry
              </Button>
              <Button component={RouterLink} to="/home" variant="outlined">
                Home
              </Button>
            </Stack>
          </Stack>
        </Box>
      );
    }

    return this.props.children;
  }
}
