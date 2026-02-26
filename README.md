# Neural Knight Frontend

Modern React frontend for the Neural Knight Chess API, implemented from `swagger.json`.

## Stack

- React + TypeScript + Vite
- Material UI (component library)
- Framer Motion (animations)
- React Router
- React Query
- Axios

## Run

```bash
npm install
npm run dev
```

Set API base URL (optional):

```bash
VITE_API_BASE_URL=http://localhost:8080
```

## Run With Docker Compose

Run production static build (nginx):

```bash
docker compose --profile prod up --build
```

Run Vite dev server with full (non-minified) React errors:

```bash
docker compose --profile dev-full-errors up --build
```

- Dev URL (full errors): `http://localhost:5173`
- Prod URL (nginx build): `http://localhost:4173`
- Default API base URL: `http://localhost:8080`

If your backend URL changes, rebuild with:

```bash
VITE_API_BASE_URL=http://your-host:8080 docker compose --profile prod up --build
```

## Implemented Pages

- `/login`:
  - `POST /api/v1/auth/login`
- `/register`:
  - `POST /api/v1/auth/register`
- `/dashboard`:
  - overview + quick navigation
- `/auth-session`:
  - `GET /api/v1/auth/me`
  - `POST /api/v1/auth/refresh`
  - `POST /api/v1/auth/logout`
  - `POST /api/v1/auth/logout-all`
- `/games`:
  - `GET /api/v1/games`
  - `POST /api/v1/games`
- `/games/:gameId`:
  - `GET /api/v1/games/{id}`
  - `POST /api/v1/games/{id}/abort`
  - `POST /api/v1/games/{id}/finish`
  - `GET /api/v1/games/{id}/moves`
  - `POST /api/v1/games/{id}/moves`
  - `GET /api/v1/games/{id}/chat`
  - `POST /api/v1/games/{id}/chat`
- `/queue`:
  - `POST /api/v1/queue/join`
  - `POST /api/v1/queue/leave`
  - `GET /api/v1/queue/status`
- `/users`:
  - `GET /api/v1/users/leaderboard`
  - `PATCH /api/v1/users/me/profile`
  - `GET /api/v1/users/{id}`
- `/health`:
  - `GET /health`

## Notes

- Light/dark theme toggle with purple chessboard-inspired visual style.
- Session state persists access/refresh tokens in local storage.
- Endpoint responses are displayed as JSON panels for fast API debugging.
