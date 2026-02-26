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
import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import SportsEsportsRoundedIcon from "@mui/icons-material/SportsEsportsRounded";
import ForumRoundedIcon from "@mui/icons-material/ForumRounded";
import GroupRoundedIcon from "@mui/icons-material/GroupRounded";
import VerifiedUserRoundedIcon from "@mui/icons-material/VerifiedUserRounded";
import FavoriteRoundedIcon from "@mui/icons-material/FavoriteRounded";
import DarkModeRoundedIcon from "@mui/icons-material/DarkModeRounded";
import LightModeRoundedIcon from "@mui/icons-material/LightModeRounded";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import { useMemo, useState } from "react";
import { Link as RouterLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "../auth/AuthContext";
import { useThemeMode } from "../theme";

const drawerWidth = 270;

const navItems = [
  { label: "Dashboard", to: "/dashboard", icon: <DashboardRoundedIcon /> },
  { label: "Games", to: "/games", icon: <SportsEsportsRoundedIcon /> },
  { label: "Queue", to: "/queue", icon: <ForumRoundedIcon /> },
  { label: "Users", to: "/users", icon: <GroupRoundedIcon /> },
  { label: "Auth Session", to: "/auth-session", icon: <VerifiedUserRoundedIcon /> },
  { label: "Health", to: "/health", icon: <FavoriteRoundedIcon /> },
];

function getDisplayName(user: unknown) {
  if (!user || typeof user !== "object") return "Player";
  const candidate = user as Record<string, unknown>;
  const name =
    candidate.display_name ??
    candidate.username ??
    candidate.name ??
    candidate.email ??
    "Player";

  return typeof name === "string" ? name : "Player";
}

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { mode, toggleMode } = useThemeMode();
  const { user, logout } = useAuth();

  const displayName = useMemo(() => getDisplayName(user), [user]);

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const drawerContent = (
    <Box sx={{ p: 2, height: "100%" }}>
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ px: 1, py: 1 }}>
        <Box
          component={motion.div}
          animate={{ rotate: [0, -8, 8, 0] }}
          transition={{ repeat: Infinity, duration: 6, ease: "easeInOut" }}
          sx={{
            width: 40,
            height: 40,
            borderRadius: 2,
            background: "linear-gradient(145deg, #7b52f4, #9d8fff)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: 700,
            color: "white",
          }}
        >
          NK
        </Box>
        <Box>
          <Typography fontWeight={700}>Neural Knight</Typography>
          <Typography variant="body2" color="text.secondary">
            Chess Control Room
          </Typography>
        </Box>
      </Stack>

      <List sx={{ mt: 2 }}>
        {navItems.map((item) => {
          const selected = location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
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
            ? "linear-gradient(45deg, rgba(182,149,255,0.09) 25%, transparent 25%), linear-gradient(-45deg, rgba(123,82,244,0.09) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(182,149,255,0.09) 75%), linear-gradient(-45deg, transparent 75%, rgba(123,82,244,0.09) 75%), radial-gradient(circle at top right, rgba(172,137,255,0.24), transparent 45%)"
            : "linear-gradient(45deg, rgba(124,77,255,0.1) 25%, transparent 25%), linear-gradient(-45deg, rgba(93,63,211,0.08) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(124,77,255,0.1) 75%), linear-gradient(-45deg, transparent 75%, rgba(93,63,211,0.08) 75%), radial-gradient(circle at top right, rgba(184,156,255,0.35), transparent 45%)",
        backgroundSize: "42px 42px, 42px 42px, 42px 42px, 42px 42px, auto",
        backgroundPosition: "0 0, 0 21px, 21px -21px, -21px 0px, 0 0",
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
            {navItems.find((item) => location.pathname.startsWith(item.to))?.label ?? "Neural Knight"}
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
        <Outlet />
      </Box>
    </Box>
  );
}
