import {
  createContext,
  PropsWithChildren,
  useContext,
  useMemo,
  useState,
} from "react";
import {
  createTheme,
  CssBaseline,
  PaletteMode,
  ThemeProvider,
} from "@mui/material";

interface ThemeModeContextValue {
  mode: PaletteMode;
  toggleMode: () => void;
}

const ThemeModeContext = createContext<ThemeModeContextValue | undefined>(
  undefined,
);

function createKnightTheme(mode: PaletteMode) {
  const isDark = mode === "dark";
  return createTheme({
    palette: {
      mode,
      primary: {
        main: isDark ? "#b695ff" : "#5d3fd3",
      },
      secondary: {
        main: isDark ? "#7f6bff" : "#7c4dff",
      },
      background: {
        default: isDark ? "#120d1f" : "#f5f1ff",
        paper: isDark ? "rgba(30, 21, 47, 0.85)" : "rgba(255, 255, 255, 0.85)",
      },
      text: {
        primary: isDark ? "#f2ebff" : "#1b1330",
        secondary: isDark ? "#cbbce8" : "#5f547f",
      },
    },
    shape: {
      borderRadius: 14,
    },
    typography: {
      fontFamily: '"Space Grotesk", "Manrope", "Segoe UI", sans-serif',
      h3: {
        fontWeight: 700,
      },
      h4: {
        fontWeight: 700,
      },
      h5: {
        fontWeight: 650,
      },
      button: {
        textTransform: "none",
        fontWeight: 600,
      },
    },
    components: {
      MuiCard: {
        styleOverrides: {
          root: {
            border: isDark
              ? "1px solid rgba(255,255,255,0.08)"
              : "1px solid rgba(90,61,180,0.18)",
            backdropFilter: "blur(8px)",
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 12,
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 12,
          },
        },
      },
    },
  });
}

export function ThemeModeProvider({ children }: PropsWithChildren) {
  const [mode, setMode] = useState<PaletteMode>(() => {
    const stored = localStorage.getItem("neural_knight_theme");
    return stored === "light" || stored === "dark" ? stored : "dark";
  });

  const toggleMode = () => {
    setMode((current) => {
      const next = current === "dark" ? "light" : "dark";
      localStorage.setItem("neural_knight_theme", next);
      return next;
    });
  };

  const theme = useMemo(() => createKnightTheme(mode), [mode]);

  return (
    <ThemeModeContext.Provider value={{ mode, toggleMode }}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ThemeModeContext.Provider>
  );
}

export function useThemeMode() {
  const context = useContext(ThemeModeContext);
  if (!context) {
    throw new Error("useThemeMode must be used within ThemeModeProvider");
  }
  return context;
}
