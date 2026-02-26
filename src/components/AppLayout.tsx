import { useEffect, useMemo, useState } from "react";
import {
  AppBar,
  Avatar,
  Box,
  Button,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import HomeRoundedIcon from "@mui/icons-material/HomeRounded";
import FlagRoundedIcon from "@mui/icons-material/FlagRounded";
import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";
import PersonRoundedIcon from "@mui/icons-material/PersonRounded";
import DarkModeRoundedIcon from "@mui/icons-material/DarkModeRounded";
import LightModeRoundedIcon from "@mui/icons-material/LightModeRounded";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import { Link as RouterLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { extractGames } from "../chess/normalize";
import { useThemeMode } from "../theme";

const drawerWidth = 280;

const navItems = [
  { label: "Home", to: "/home", icon: <HomeRoundedIcon /> },
  { label: "Queue", to: "/queue", icon: <FlagRoundedIcon /> },
  { label: "History", to: "/history", icon: <HistoryRoundedIcon /> },
  { label: "Profile", to: "/profile", icon: <PersonRoundedIcon /> },
] as const;

function getDisplayName(user: unknown) {
  if (!user || typeof user !== "object") return "Player";
  const candidate = user as Record<string, unknown>;
  const name =
    candidate.display_name ??
    candidate.displayName ??
    candidate.username ??
    candidate.name ??
    candidate.email ??
    "Player";

  return typeof name === "string" ? name : "Player";
}

function isSelected(pathname: string, navPath: string) {
  if (navPath === "/home") {
    return pathname === "/home" || pathname === "/";
  }
  return pathname === navPath || pathname.startsWith(`${navPath}/`);
}

function getHeaderTitle(pathname: string) {
  if (pathname.startsWith("/play/")) return "Live Game";
  return navItems.find((item) => isSelected(pathname, item.to))?.label ?? "Neural Knight";
}

function safeDecodePathSegment(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { mode, toggleMode } = useThemeMode();
  const { user, logout, isAuthenticated } = useAuth();
  const isLiveGameRoute = location.pathname.startsWith("/play/");
  const [autoRedirectPaused, setAutoRedirectPaused] = useState(() => {
    return sessionStorage.getItem("neural_knight_pause_active_redirect") === "1";
  });

  const displayName = useMemo(() => getDisplayName(user), [user]);

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const activeGameQuery = useQuery({
    queryKey: ["layout", "active-game-redirect"],
    queryFn: () => apiClient.listGames({ status: "active", limit: 1, offset: 0 }),
    enabled: isAuthenticated,
    refetchInterval: 20000,
    staleTime: 8000,
  });

  const activeGame = useMemo(() => {
    const games = extractGames(activeGameQuery.data);
    return games.find((game) => game.status === "active") ?? null;
  }, [activeGameQuery.data]);

  useEffect(() => {
    if (!location.search.includes("pause_active_redirect=1")) return;
    sessionStorage.setItem("neural_knight_pause_active_redirect", "1");
    setAutoRedirectPaused(true);
    navigate(location.pathname, { replace: true });
  }, [location.pathname, location.search, navigate]);

  useEffect(() => {
    const activeId = activeGame?.id;
    if (!activeId) return;
    if (autoRedirectPaused) return;
    if (location.pathname.startsWith("/play/")) {
      const current = safeDecodePathSegment(location.pathname.split("/")[2] ?? "");
      if (current === activeId) return;
    }
    navigate(`/play/${encodeURIComponent(activeId)}`, { replace: true });
  }, [activeGame?.id, autoRedirectPaused, location.pathname, navigate]);

  const leaveGameView = () => {
    sessionStorage.setItem("neural_knight_pause_active_redirect", "1");
    setAutoRedirectPaused(true);
    navigate("/home", { replace: true });
  };

  if (isLiveGameRoute) {
    return (
      <Box
        sx={{
          width: "100%",
          height: "100vh",
          overflow: "hidden",
          backgroundColor: "background.default",
          backgroundImage:
            mode === "dark"
              ? "radial-gradient(circle at 15% 20%, rgba(126,91,206,0.2), transparent 38%), radial-gradient(circle at 85% 15%, rgba(83,58,148,0.24), transparent 42%)"
              : "radial-gradient(circle at 15% 20%, rgba(161,132,230,0.26), transparent 36%), radial-gradient(circle at 85% 15%, rgba(126,95,205,0.2), transparent 42%)",
        }}
      >
        <Box
          sx={{
            position: "fixed",
            top: 12,
            left: 12,
            zIndex: 1200,
            display: "flex",
            gap: 1,
          }}
        >
          <Button size="small" variant="contained" onClick={leaveGameView}>
            Home
          </Button>
          <Button
            size="small"
            variant="outlined"
            onClick={() => navigate("/history?pause_active_redirect=1", { replace: true })}
          >
            History
          </Button>
        </Box>
        <Box component="main" sx={{ width: "100%", height: "100%" }}>
          <Outlet />
        </Box>
      </Box>
    );
  }

  const drawerContent = (
    <Box sx={{ p: 2, height: "100%" }}>
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ px: 1, py: 1 }}>
        <Box
          component={motion.div}
          animate={{ rotate: [0, -6, 6, 0] }}
          transition={{ repeat: Infinity, duration: 7, ease: "easeInOut" }}
          sx={{
            width: 42,
            height: 42,
            borderRadius: 2,
            background: "linear-gradient(145deg, #5d3fd3, #8f6dff)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: 700,
            color: "white",
            letterSpacing: 0.5,
          }}
        >
          NK
        </Box>
        <Box>
          <Typography fontWeight={700}>Neural Knight</Typography>
          <Typography variant="body2" color="text.secondary">
            Chess Arena
          </Typography>
        </Box>
      </Stack>

      <List sx={{ mt: 2 }}>
        {navItems.map((item) => {
          const selected = isSelected(location.pathname, item.to);
          return (
            <ListItemButton
              key={item.to}
              component={RouterLink}
              to={item.to}
              selected={selected}
              onClick={() => setMobileOpen(false)}
              sx={{
                borderRadius: 2,
                mb: 0.5,
                "&.Mui-selected": {
                  backgroundColor: "primary.main",
                  color: "primary.contrastText",
                },
                "&.Mui-selected .MuiListItemIcon-root": {
                  color: "inherit",
                },
              }}
            >
              <ListItemIcon>{item.icon}</ListItemIcon>
              <ListItemText primary={item.label} />
            </ListItemButton>
          );
        })}
      </List>
    </Box>
  );

  return (
    <Box
      sx={{
        display: "flex",
        minHeight: "100vh",
        backgroundColor: "background.default",
        backgroundImage:
          mode === "dark"
            ? "radial-gradient(circle at 15% 20%, rgba(155,113,255,0.22), transparent 35%), radial-gradient(circle at 85% 10%, rgba(101,66,182,0.3), transparent 35%), linear-gradient(145deg, rgba(210,180,255,0.06) 25%, transparent 25%), linear-gradient(-145deg, rgba(98,70,170,0.08) 25%, transparent 25%)"
            : "radial-gradient(circle at 20% 15%, rgba(163,128,255,0.26), transparent 35%), radial-gradient(circle at 85% 12%, rgba(130,97,230,0.24), transparent 35%), linear-gradient(145deg, rgba(109,69,206,0.08) 25%, transparent 25%), linear-gradient(-145deg, rgba(166,130,247,0.12) 25%, transparent 25%)",
        backgroundSize: "auto, auto, 42px 42px, 42px 42px",
        backgroundPosition: "0 0, 0 0, 0 0, 0 21px",
      }}
    >
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          width: { md: `calc(100% - ${drawerWidth}px)` },
          ml: { md: `${drawerWidth}px` },
          backgroundColor: "transparent",
          backdropFilter: "blur(10px)",
          borderBottom: (theme) => `1px solid ${theme.palette.divider}`,
        }}
      >
        <Toolbar>
          <IconButton
            color="inherit"
            edge="start"
            onClick={() => setMobileOpen((open) => !open)}
            sx={{ mr: 1, display: { md: "none" } }}
          >
            <MenuRoundedIcon />
          </IconButton>

          <Typography variant="h6" sx={{ flexGrow: 1 }}>
            {getHeaderTitle(location.pathname)}
          </Typography>

          <Tooltip title={mode === "dark" ? "Switch to light" : "Switch to dark"}>
            <IconButton color="inherit" onClick={toggleMode}>
              {mode === "dark" ? <LightModeRoundedIcon /> : <DarkModeRoundedIcon />}
            </IconButton>
          </Tooltip>

          <Stack direction="row" spacing={1.2} alignItems="center" sx={{ ml: 1.5 }}>
            <Avatar sx={{ width: 32, height: 32, bgcolor: "primary.main" }}>
              {displayName.slice(0, 1).toUpperCase()}
            </Avatar>
            <Typography sx={{ display: { xs: "none", sm: "block" } }}>{displayName}</Typography>
            <Button color="inherit" startIcon={<LogoutRoundedIcon />} onClick={handleLogout}>
              Logout
            </Button>
          </Stack>
        </Toolbar>
      </AppBar>

      <Box component="nav" sx={{ width: { md: drawerWidth }, flexShrink: { md: 0 } }}>
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: "block", md: "none" },
            "& .MuiDrawer-paper": { boxSizing: "border-box", width: drawerWidth },
          }}
        >
          {drawerContent}
        </Drawer>

        <Drawer
          variant="permanent"
          sx={{
            display: { xs: "none", md: "block" },
            "& .MuiDrawer-paper": {
              boxSizing: "border-box",
              width: drawerWidth,
              borderRight: (theme) => `1px solid ${theme.palette.divider}`,
              backgroundColor: "background.paper",
            },
          }}
          open
        >
          {drawerContent}
        </Drawer>
      </Box>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          width: { md: `calc(100% - ${drawerWidth}px)` },
          px: { xs: 2, md: 4 },
          py: 3,
          mt: 8,
        }}
      >
        {autoRedirectPaused && activeGame ? (
          <Box sx={{ mb: 1.5 }}>
            <Button
              size="small"
              variant="outlined"
              onClick={() => {
                sessionStorage.removeItem("neural_knight_pause_active_redirect");
                setAutoRedirectPaused(false);
              }}
            >
              Resume Auto-Return To Live Game
            </Button>
          </Box>
        ) : null}
        <Outlet />
      </Box>
    </Box>
  );
}
