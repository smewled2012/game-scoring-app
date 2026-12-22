# Game Scoring App — Scaffold

This is a starter scaffold matching the design spec: Python/FastAPI backend, Angular frontend, PostgreSQL database.

## What's included

**Backend (`/backend`)**
- SQLAlchemy models: `User`, `GameType`, `GameSession`, `Participant`, `Match`, `MatchResult`
- Pydantic schemas for request/response validation
- Routers: `/auth`, `/users/me`, `/game-types`, `/sessions`, `/matches`
- JWT auth (register/login, `get_current_user` dependency)
- Standings endpoint that computes wins/points/rank per session
- `docker-compose.yml` + `Dockerfile` for local dev with Postgres

**Frontend (`/frontend`)**
- `core/models/models.ts` — TypeScript interfaces mirroring the backend schemas
- `core/services/api.service.ts` — typed HTTP client for every backend endpoint
- `features/leaderboard/leaderboard.component.ts` — working standalone Angular Material component as a pattern to copy for the other features (dashboard, session detail, new-session wizard, auth)
- `environments/environment.ts` — API base URL config

## Not yet scaffolded (next steps)
- Angular CLI project files (`angular.json`, `package.json`, `main.ts`, `app.config.ts`) — run `ng new frontend` and drop these files in, or ask to have them generated
- Alembic migration setup (currently using `Base.metadata.create_all` for dev convenience only)
- Auth guard/interceptor on the Angular side to attach the JWT to requests
- Remaining feature components: auth (login/register), dashboard, session detail, new-session wizard

## Running the backend locally
```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
# with Postgres running locally, or:
docker compose up
```
API docs will be available at `http://localhost:8000/docs`.

## Quick API walkthrough
1. `POST /auth/register` → create a user
2. `POST /auth/login` (form-encoded `username`/`password`) → get a JWT
3. `POST /game-types` (auth required) → e.g. `{"name": "8-Ball", "scoring_rules": {"win_condition": "race_to", "race_to": 5}}`
4. `POST /sessions` (auth required) → create a casual or competition session with 2+ `participant_user_ids`
5. `POST /matches` (auth required) → log a match's results against session participants
6. `GET /sessions/{id}/standings` → computed leaderboard
