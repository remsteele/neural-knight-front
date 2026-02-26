import { Navigate, Route, Routes, useParams } from "react-router-dom";
import { AppLayout } from "./components/AppLayout";
import { PlayErrorBoundary } from "./components/PlayErrorBoundary";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { DashboardPage } from "./pages/DashboardPage";
import { GameDetailPage } from "./pages/GameDetailPage";
import { GamesPage } from "./pages/GamesPage";
import { LoginPage } from "./pages/LoginPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { QueuePage } from "./pages/QueuePage";
import { RegisterPage } from "./pages/RegisterPage";
import { FriendsPage } from "./pages/FriendsPage";
import { UsersPage } from "./pages/UsersPage";

function LegacyGameRedirect() {
  const params = useParams();
  const gameId = params.gameId ?? "";
  return <Navigate to={`/play/${encodeURIComponent(gameId)}`} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Navigate to="/home" replace />} />
          <Route path="/home" element={<DashboardPage />} />
          <Route path="/queue" element={<QueuePage />} />
          <Route path="/history" element={<GamesPage />} />
          <Route path="/friends" element={<FriendsPage />} />
          <Route path="/profile" element={<UsersPage />} />
          <Route
            path="/play/:gameId"
            element={(
              <PlayErrorBoundary>
                <GameDetailPage />
              </PlayErrorBoundary>
            )}
          />

          <Route path="/dashboard" element={<Navigate to="/home" replace />} />
          <Route path="/games" element={<Navigate to="/history" replace />} />
          <Route path="/games/:gameId" element={<LegacyGameRedirect />} />
          <Route path="/users" element={<Navigate to="/profile" replace />} />
          <Route path="/auth-session" element={<Navigate to="/profile" replace />} />
          <Route path="/health" element={<Navigate to="/home" replace />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
