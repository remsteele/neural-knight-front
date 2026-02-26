import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  AppBar,
  Avatar,
  Badge,
  Box,
  Button,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Snackbar,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import HomeRoundedIcon from "@mui/icons-material/HomeRounded";
import FlagRoundedIcon from "@mui/icons-material/FlagRounded";
import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";
import PersonRoundedIcon from "@mui/icons-material/PersonRounded";
import PeopleRoundedIcon from "@mui/icons-material/PeopleRounded";
import NotificationsRoundedIcon from "@mui/icons-material/NotificationsRounded";
import DarkModeRoundedIcon from "@mui/icons-material/DarkModeRounded";
import LightModeRoundedIcon from "@mui/icons-material/LightModeRounded";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import { Link as RouterLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { extractGame, extractGames, extractNotifications, extractProfile, getUserLabel } from "../chess/normalize";
import { useThemeMode } from "../theme";

const drawerWidth = 280;

const navItems = [
  { label: "Home", to: "/home", icon: <HomeRoundedIcon /> },
  { label: "Queue", to: "/queue", icon: <FlagRoundedIcon /> },
  { label: "History", to: "/history", icon: <HistoryRoundedIcon /> },
  { label: "Friends", to: "/friends", icon: <PeopleRoundedIcon /> },
  { label: "Profile", to: "/profile", icon: <PersonRoundedIcon /> },
] as const;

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

interface NotificationToast {
  id: string;
  kind: string | null;
  title: string;
  message: string;
}

const seenNotificationIDsStorageKey = "neural_knight_seen_notification_ids";
const maxPersistedSeenNotificationIDs = 500;
const notificationToastFreshWindowMs = 45_000;

function notificationToastSeverity(kind: string | null) {
  if (kind === "friend_request_declined" || kind === "challenge_declined") return "warning";
  if (
    kind === "friend_request_accepted" ||
    kind === "challenge_accepted" ||
    kind === "rematch_accepted"
  ) {
    return "success";
  }
  return "info";
}

function loadSeenNotificationIDs() {
  if (typeof window === "undefined") return new Set<string>();
  try {
    const raw = window.localStorage.getItem(seenNotificationIDsStorageKey);
    if (!raw) return new Set<string>();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set<string>();
    return new Set(parsed.filter((value): value is string => typeof value === "string" && value.length > 0));
  } catch {
    return new Set<string>();
  }
}

function persistSeenNotificationIDs(ids: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    const compact = Array.from(ids).slice(-maxPersistedSeenNotificationIDs);
    window.localStorage.setItem(seenNotificationIDsStorageKey, JSON.stringify(compact));
  } catch {
    // Ignore storage write errors (private mode/quota/etc).
  }
}

function isFreshNotification(createdAt: string | null, nowMs: number) {
  if (!createdAt) return false;
  const parsed = Date.parse(createdAt);
  if (!Number.isFinite(parsed)) return false;
  return nowMs - parsed <= notificationToastFreshWindowMs;
}

function formatNotificationSentAt(createdAt: string | null, nowMs = Date.now()) {
  if (!createdAt) return "";
  const parsed = Date.parse(createdAt);
  if (!Number.isFinite(parsed)) return "";

  const diffMs = nowMs - parsed;
  if (diffMs < 60_000) return "Just now";
  if (diffMs < 3_600_000) return `${Math.floor(diffMs / 60_000)}m ago`;
  if (diffMs < 86_400_000) return `${Math.floor(diffMs / 3_600_000)}h ago`;
  return new Date(parsed).toLocaleString();
}

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notificationsAnchor, setNotificationsAnchor] = useState<HTMLElement | null>(null);
  const [notificationToastQueue, setNotificationToastQueue] = useState<NotificationToast[]>([]);
  const [activeNotificationToast, setActiveNotificationToast] = useState<NotificationToast | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { mode, toggleMode } = useThemeMode();
  const { user, logout, isAuthenticated } = useAuth();
  const isLiveGameRoute = location.pathname.startsWith("/play/");
  const notificationsInitializedRef = useRef(false);
  const seenNotificationIDsRef = useRef<Set<string>>(loadSeenNotificationIDs());
  const [autoRedirectPaused, setAutoRedirectPaused] = useState(() => {
    return sessionStorage.getItem("neural_knight_pause_active_redirect") === "1";
  });

  const profile = useMemo(() => extractProfile(user), [user]);
  const displayName = getUserLabel(profile);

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

  const notificationsQuery = useQuery({
    queryKey: ["notifications", "menu"],
    queryFn: () => apiClient.listNotifications({ limit: 20, offset: 0 }),
    enabled: isAuthenticated,
    refetchInterval: 6000,
    staleTime: 2000,
  });

  const notificationsState = useMemo(
    () => extractNotifications(notificationsQuery.data),
    [notificationsQuery.data],
  );

  const invalidateSocialQueries = () => {
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
    queryClient.invalidateQueries({ queryKey: ["friends"] });
  };

  const markNotificationReadMutation = useMutation({
    mutationFn: (id: string) => apiClient.markNotificationRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const markAllNotificationsReadMutation = useMutation({
    mutationFn: () => apiClient.markAllNotificationsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const acceptFriendRequestMutation = useMutation({
    mutationFn: (id: string) => apiClient.acceptFriendRequest(id),
    onSuccess: invalidateSocialQueries,
  });

  const declineFriendRequestMutation = useMutation({
    mutationFn: (id: string) => apiClient.declineFriendRequest(id),
    onSuccess: invalidateSocialQueries,
  });

  const acceptChallengeMutation = useMutation({
    mutationFn: (id: string) => apiClient.acceptChallenge(id),
    onSuccess: (payload) => {
      invalidateSocialQueries();
      const payloadRecord = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : null;
      const game = extractGame(payloadRecord?.game);
      if (game?.id) {
        setNotificationsAnchor(null);
        navigate(`/play/${encodeURIComponent(game.id)}`);
      }
    },
  });

  const declineChallengeMutation = useMutation({
    mutationFn: (id: string) => apiClient.declineChallenge(id),
    onSuccess: invalidateSocialQueries,
  });

  useEffect(() => {
    if (isAuthenticated) return;
    notificationsInitializedRef.current = false;
    seenNotificationIDsRef.current.clear();
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(seenNotificationIDsStorageKey);
    }
    setNotificationToastQueue([]);
    setActiveNotificationToast(null);
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (!notificationsQuery.isSuccess) return;

    const seenIDs = seenNotificationIDsRef.current;
    let seenChanged = false;
    if (!notificationsInitializedRef.current) {
      for (const notification of notificationsState.items) {
        if (notification.id && !seenIDs.has(notification.id)) {
          seenIDs.add(notification.id);
          seenChanged = true;
        }
      }
      if (seenChanged) {
        persistSeenNotificationIDs(seenIDs);
      }
      notificationsInitializedRef.current = true;
      return;
    }

    const nowMs = Date.now();
    const newToasts: NotificationToast[] = [];
    for (const notification of notificationsState.items) {
      if (!notification.id || seenIDs.has(notification.id)) {
        continue;
      }
      seenIDs.add(notification.id);
      seenChanged = true;
      if (isFreshNotification(notification.createdAt, nowMs)) {
        newToasts.push({
          id: notification.id,
          kind: notification.kind,
          title: notification.title,
          message: notification.message,
        });
      }
    }

    if (seenChanged) {
      persistSeenNotificationIDs(seenIDs);
    }

    if (newToasts.length > 0) {
      setNotificationToastQueue((current) => [...current, ...newToasts]);
    }
  }, [isAuthenticated, notificationsQuery.isSuccess, notificationsState.items]);

  useEffect(() => {
    if (activeNotificationToast || notificationToastQueue.length === 0) return;
    const [nextToast, ...rest] = notificationToastQueue;
    setActiveNotificationToast(nextToast);
    setNotificationToastQueue(rest);
  }, [activeNotificationToast, notificationToastQueue]);

  const closeNotificationToast = (_event?: unknown, reason?: string) => {
    if (reason === "clickaway") return;
    setActiveNotificationToast(null);
  };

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

  if (isLiveGameRoute) {
    return (
      <>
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
          <Box component="main" sx={{ width: "100%", height: "100%" }}>
            <Outlet />
          </Box>
        </Box>
        <Snackbar
          open={Boolean(activeNotificationToast)}
          autoHideDuration={2600}
          onClose={closeNotificationToast}
          anchorOrigin={{ vertical: "top", horizontal: "right" }}
        >
          <Alert
            onClose={closeNotificationToast}
            severity={notificationToastSeverity(activeNotificationToast?.kind ?? null)}
            variant="standard"
            sx={{ width: "100%", maxWidth: 360 }}
          >
            <Typography fontWeight={700} variant="body2">
              {activeNotificationToast?.title ?? "New Notification"}
            </Typography>
            <Typography variant="caption">{activeNotificationToast?.message ?? ""}</Typography>
          </Alert>
        </Snackbar>
      </>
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

          <Tooltip title="Notifications">
            <IconButton
              color="inherit"
              sx={{ ml: 1 }}
              onClick={(event) => setNotificationsAnchor(event.currentTarget)}
            >
              <Badge
                color="error"
                badgeContent={notificationsState.unreadCount}
                max={99}
              >
                <NotificationsRoundedIcon />
              </Badge>
            </IconButton>
          </Tooltip>

          <Stack direction="row" spacing={1.2} alignItems="center" sx={{ ml: 1.5 }}>
            <Avatar
              src={profile.avatarUrl ?? undefined}
              sx={{ width: 32, height: 32, bgcolor: "primary.main" }}
            >
              {displayName.slice(0, 1).toUpperCase()}
            </Avatar>
            <Typography sx={{ display: { xs: "none", sm: "block" } }}>{displayName}</Typography>
            <Button color="inherit" startIcon={<LogoutRoundedIcon />} onClick={handleLogout}>
              Logout
            </Button>
          </Stack>
        </Toolbar>
      </AppBar>

      <Menu
        anchorEl={notificationsAnchor}
        open={Boolean(notificationsAnchor)}
        onClose={() => setNotificationsAnchor(null)}
        PaperProps={{ sx: { width: 420, maxWidth: "calc(100vw - 20px)" } }}
      >
        <Box sx={{ px: 1.5, py: 1 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography fontWeight={700}>Notifications</Typography>
            <Button
              size="small"
              disabled={notificationsState.unreadCount === 0 || markAllNotificationsReadMutation.isPending}
              onClick={() => markAllNotificationsReadMutation.mutate()}
            >
              Mark all read
            </Button>
          </Stack>
        </Box>
        <Divider />
        {notificationsState.items.length === 0 ? (
          <MenuItem disabled>No notifications yet.</MenuItem>
        ) : (
          notificationsState.items.map((notification) => {
            const isFriendRequest = notification.kind === "friend_request";
            const isChallengeIncoming =
              notification.kind === "challenge_received" ||
              notification.kind === "rematch_received";
            const isChallengeAccepted =
              notification.kind === "challenge_accepted" ||
              notification.kind === "rematch_accepted";
            const isBusy =
              markNotificationReadMutation.isPending ||
              acceptFriendRequestMutation.isPending ||
              declineFriendRequestMutation.isPending ||
              acceptChallengeMutation.isPending ||
              declineChallengeMutation.isPending;
            const sentAtLabel = formatNotificationSentAt(notification.createdAt);

            return (
              <Box
                key={notification.id ?? `${notification.kind}-${notification.createdAt}`}
                sx={{ px: 1.5, py: 1, borderBottom: "1px solid", borderColor: "divider" }}
              >
                <Stack spacing={0.6}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Avatar
                      src={notification.actor?.avatarUrl ?? undefined}
                      sx={{ width: 28, height: 28, bgcolor: "primary.main" }}
                    >
                      {(notification.actor?.displayName ?? notification.actor?.username ?? "N").slice(0, 1).toUpperCase()}
                    </Avatar>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography fontWeight={700} noWrap>
                        {notification.title}
                      </Typography>
                      <Typography variant="body2" color="text.secondary" noWrap>
                        {notification.message}
                      </Typography>
                      {sentAtLabel ? (
                        <Typography variant="caption" color="text.secondary">
                          {sentAtLabel}
                        </Typography>
                      ) : null}
                    </Box>
                    {!notification.isRead && notification.id ? (
                      <Button
                        size="small"
                        disabled={isBusy}
                        onClick={() => markNotificationReadMutation.mutate(notification.id as string)}
                      >
                        Read
                      </Button>
                    ) : null}
                  </Stack>

                  {isFriendRequest && notification.friendRequestId ? (
                    <Stack direction="row" spacing={1}>
                      <Button
                        size="small"
                        variant="contained"
                        disabled={isBusy}
                        onClick={() => {
                          acceptFriendRequestMutation.mutate(notification.friendRequestId as string);
                          if (notification.id) {
                            markNotificationReadMutation.mutate(notification.id);
                          }
                        }}
                      >
                        Accept
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        disabled={isBusy}
                        onClick={() => {
                          declineFriendRequestMutation.mutate(notification.friendRequestId as string);
                          if (notification.id) {
                            markNotificationReadMutation.mutate(notification.id);
                          }
                        }}
                      >
                        Decline
                      </Button>
                    </Stack>
                  ) : null}

                  {isChallengeIncoming && notification.challengeId ? (
                    <Stack direction="row" spacing={1}>
                      <Button
                        size="small"
                        variant="contained"
                        disabled={isBusy}
                        onClick={() => {
                          acceptChallengeMutation.mutate(notification.challengeId as string);
                          if (notification.id) {
                            markNotificationReadMutation.mutate(notification.id);
                          }
                        }}
                      >
                        Accept
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        disabled={isBusy}
                        onClick={() => {
                          declineChallengeMutation.mutate(notification.challengeId as string);
                          if (notification.id) {
                            markNotificationReadMutation.mutate(notification.id);
                          }
                        }}
                      >
                        Decline
                      </Button>
                    </Stack>
                  ) : null}

                  {isChallengeAccepted && notification.gameId ? (
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => {
                        if (notification.id) {
                          markNotificationReadMutation.mutate(notification.id);
                        }
                        setNotificationsAnchor(null);
                        navigate(`/play/${encodeURIComponent(notification.gameId as string)}`);
                      }}
                    >
                      Open Game
                    </Button>
                  ) : null}
                </Stack>
              </Box>
            );
          })
        )}
      </Menu>

      <Snackbar
        open={Boolean(activeNotificationToast)}
        autoHideDuration={2600}
        onClose={closeNotificationToast}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
      >
        <Alert
          onClose={closeNotificationToast}
          severity={notificationToastSeverity(activeNotificationToast?.kind ?? null)}
          variant="standard"
          sx={{ width: "100%", maxWidth: 360 }}
        >
          <Typography fontWeight={700} variant="body2">
            {activeNotificationToast?.title ?? "New Notification"}
          </Typography>
          <Typography variant="caption">{activeNotificationToast?.message ?? ""}</Typography>
        </Alert>
      </Snackbar>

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
